// Casos de uso de carrinho, checkout, pedidos e pagamento (regras de negócio).
// Toda mudança de estoque roda em withTransaction, travando primeiro o pedido e depois as variantes
// em ordem crescente de id. Chamadas ao Mercado Pago e ao Melhor Envio ficam FORA das transações.
import { db } from '../config/db.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { AppError } from '../utils/AppError.js';
import { withTransaction } from '../utils/transaction.js';
import {
  RESERVATION_MINUTES, PAID, FAILED, STILL_PROCESSING, newOrderCode, priceLines, unavailableError, toPublicOrder,
} from '../domain/pedido.domain.js';
import * as repo from '../domain/repository/checkout.repository.js';
import { quoteShipping } from '../domain/externalProxy/melhorEnvio.proxy.js';
import { createPixPayment, createCardPayment, getPayment } from '../domain/externalProxy/mercadoPago.proxy.js';

// Integrações externas num objeto só: os testes trocam por versões falsas (nenhuma API real é chamada).
export const providers = { quoteShipping, createPixPayment, createCardPayment, getPayment };
export { RESERVATION_MINUTES, newOrderCode };

const includeDemo = env.APP_ENV !== 'production'; // [DEMO] nunca é vendido em produção

// ---------- Carrinho ----------

async function priceItems(conn, items, { lock = false } = {}) {
  const rows = await repo.findVariantsForSale(conn, items.map((i) => i.variantId), { includeDemo, lock });
  return priceLines(items, rows);
}

// Público: o navegador guarda só {variantId, quantity}; preço e disponibilidade vêm sempre daqui.
export async function quoteCart(items) {
  const { lines, subtotalCents, ok } = await priceItems(db, items);
  return { items: lines, subtotalCents, ok };
}

// ---------- Promoções da loja (as mesmas que a vitrine anuncia, via /checkout/config) ----------

export const FREE_SHIPPING_MIN_CENTS = 49900; // frete mais barato grátis a partir de R$ 499 em produtos
export const PIX_DISCOUNT_PERCENT = 5;
export const pixDiscountCents = (subtotalCents) => Math.round((subtotalCents * PIX_DISCOUNT_PERCENT) / 100);

// A partir do mínimo, a opção mais barata sai de graça; as outras mantêm o preço cotado.
export function applyFreeShipping(options, subtotalCents) {
  if (subtotalCents < FREE_SHIPPING_MIN_CENTS || options.length === 0) return options;
  const cheapest = options.reduce((a, b) => (b.priceCents < a.priceCents ? b : a));
  return options.map((o) => (o === cheapest ? { ...o, priceCents: 0, free: true } : o));
}

// ---------- Frete ----------

async function originCep() {
  const cep = (await repo.findSetting('origin_cep'))?.replace(/\D/g, '');
  if (!cep || cep.length !== 8) throw new AppError(503, 'CEP de origem da loja não configurado', { code: 'shipping_unavailable' });
  return cep;
}

export async function quoteShippingForCart({ cep, items }) {
  const cart = await priceItems(db, items);
  if (!cart.ok) throw unavailableError(cart.lines);
  const quantity = items.reduce((s, i) => s + i.quantity, 0);
  const options = await providers.quoteShipping({ fromCep: await originCep(), toCep: cep, quantity, insuranceCents: cart.subtotalCents });
  return { options: applyFreeShipping(options, cart.subtotalCents), subtotalCents: cart.subtotalCents };
}

// ---------- Checkout ----------

export async function maxInstallments() {
  const n = Number(await repo.findSetting('card_max_installments'));
  return Number.isInteger(n) && n >= 1 && n <= 12 ? n : 3;
}

export async function checkout(input) {
  // Clique duplo / reenvio: devolve o pedido que já existe, sem reservar de novo.
  const existing = await repo.findOrderCodeByIdempotencyKey(input.idempotencyKey);
  if (existing) return getOrderByCode(existing);

  if (input.payment.method === 'card' && input.payment.installments > (await maxInstallments())) {
    throw AppError.badRequest('Número de parcelas não permitido');
  }

  // Frete recalculado aqui: o preço do frete nunca vem do navegador.
  const { options } = await quoteShippingForCart({ cep: input.address.cep, items: input.items });
  const shipping = options.find((o) => o.id === input.shippingServiceId);
  if (!shipping) throw AppError.badRequest('Opção de frete indisponível para este CEP. Calcule o frete de novo.');

  const method = input.payment.method;
  const expiresAt = new Date(Date.now() + RESERVATION_MINUTES[method] * 60_000);
  let order;
  try {
    order = await withTransaction(db, (conn) => createOrderTx(conn, input, shipping, expiresAt));
  } catch (err) {
    // Mesmo pedido enviado duas vezes ao mesmo tempo: o segundo espera a trava do primeiro e falha
    // (chave duplicada ou "sem estoque", já que o primeiro reservou). Se o primeiro gravou, devolve ele.
    const code = await repo.findOrderCodeByIdempotencyKey(input.idempotencyKey);
    if (code) return getOrderByCode(code);
    throw err;
  }

  let payment;
  try {
    payment = method === 'pix'
      ? await providers.createPixPayment({ order, customer: input.customer, expiresAt })
      : await providers.createCardPayment({ order, customer: input.customer, card: input.payment });
  } catch (err) {
    await releaseOrder(order.id, 'canceled', `falha ao criar pagamento: ${err.message}`.slice(0, 255));
    throw err;
  }
  await applyPayment(payment);
  return getOrderByCode(order.code);
}

async function createOrderTx(conn, input, shipping, expiresAt) {
  const { customer: c, address: a } = input;
  const customerId = await repo.upsertCustomer(conn, c);

  const sorted = [...input.items].sort((x, y) => x.variantId - y.variantId);
  const cart = await priceItems(conn, sorted, { lock: true });
  if (!cart.ok) throw unavailableError(cart.lines);
  for (const l of cart.lines) await repo.reserveVariant(conn, l.variantId, l.quantity);

  const code = newOrderCode();
  const discountCents = input.payment.method === 'pix' ? pixDiscountCents(cart.subtotalCents) : 0;
  const totalCents = cart.subtotalCents + shipping.priceCents - discountCents;
  const orderId = await repo.insertOrder(conn, {
    code,
    customer_id: customerId,
    payment_method: input.payment.method,
    subtotal_cents: cart.subtotalCents,
    shipping_cents: shipping.priceCents,
    discount_cents: discountCents,
    total_cents: totalCents,
    recipient_name: a.recipientName, cep: a.cep, street: a.street, number: a.number, complement: a.complement ?? null,
    district: a.district, city: a.city, uf: a.uf,
    shipping_carrier: shipping.carrier, shipping_service: shipping.service, shipping_service_id: shipping.id, shipping_days: shipping.days,
    reservation_expires_at: expiresAt,
    idempotency_key: input.idempotencyKey,
  });
  await repo.insertOrderItems(conn, orderId, cart.lines);
  await repo.insertStatusHistory(conn, orderId, null, 'pending_payment', 'pedido criado, estoque reservado');
  return { id: orderId, code, totalCents };
}

// ---------- Mudanças de status (todas idempotentes: o mesmo aviso duas vezes não baixa estoque duas vezes) ----------

export async function setStatus(conn, order, to, note) {
  await repo.updateOrderStatus(conn, order.id, to);
  await repo.insertStatusHistory(conn, order.id, order.status, to, note);
}

// Devolve a reserva de um pedido que ainda aguarda pagamento. Em qualquer outro status não faz nada.
export async function releaseTx(conn, order, to, note) {
  if (order?.status !== 'pending_payment') return false;
  for (const i of await repo.lockOrderItems(conn, order.id)) await repo.releaseVariant(conn, i.variant_id, i.quantity);
  await setStatus(conn, order, to, note);
  return true;
}

export function releaseOrder(orderId, to, note) {
  return withTransaction(db, async (conn) => releaseTx(conn, await repo.lockOrder(conn, 'id', orderId), to, note));
}

// Aplica o status de um pagamento do provedor ao pedido (resposta do cartão, aviso do webhook ou conferência).
export async function applyPayment(payment) {
  await withTransaction(db, async (conn) => {
    const order = await repo.lockOrder(conn, 'code', payment.externalReference);
    if (!order) {
      logger.warn({ paymentId: payment.providerPaymentId }, 'pagamento sem pedido correspondente');
      return;
    }
    await repo.upsertPayment(conn, order.id, order.payment_method, payment);

    if (FAILED.includes(payment.status)) {
      await releaseTx(conn, order, 'canceled', `pagamento ${payment.status} (${payment.statusDetail ?? '-'})`);
      return;
    }
    if (['refunded', 'charged_back'].includes(payment.status) && order.status !== 'refunded' && order.status !== 'pending_payment') {
      // Estoque não volta sozinho: o par só volta à venda quando a loja recebe a devolução.
      await setStatus(conn, order, 'refunded', `pagamento ${payment.status}`);
      return;
    }
    if (!PAID.includes(payment.status) || ['paid', 'shipped', 'delivered', 'refunded'].includes(order.status)) return;

    if (payment.amountCents !== order.total_cents) {
      logger.error({ order: order.code, paid: payment.amountCents, total: order.total_cents }, 'valor pago diferente do pedido');
      await repo.insertStatusHistory(conn, order.id, order.status, order.status, `ATENÇÃO: pago ${payment.amountCents} centavos, pedido ${order.total_cents}`);
      return;
    }

    const items = await repo.lockOrderItems(conn, order.id);
    if (order.status === 'pending_payment') {
      for (const i of items) await repo.sellReservedVariant(conn, i.variant_id, i.quantity);
      await setStatus(conn, order, 'paid', `pagamento aprovado (${payment.providerPaymentId})`);
      return;
    }
    // Aprovado DEPOIS de expirar/cancelar (raro: ex. cartão em análise antifraude). A reserva já foi devolvida,
    // então só baixa se ainda houver o par; senão fica registrado para a loja reembolsar.
    if (items.every((i) => i.available_qty >= i.quantity)) {
      for (const i of items) await repo.sellVariant(conn, i.variant_id, i.quantity);
      await setStatus(conn, order, 'paid', `pagamento aprovado após ${order.status} (${payment.providerPaymentId})`);
    } else {
      logger.error({ order: order.code }, 'pagamento aprovado sem estoque: reembolsar');
      await repo.insertStatusHistory(conn, order.id, order.status, order.status, `ATENÇÃO: pago após ${order.status} e sem estoque; reembolsar ${payment.providerPaymentId}`);
    }
  });
}

// Aviso do Mercado Pago (assinatura já conferida no controller): registra o evento, busca o pagamento na API e aplica.
export async function handlePaymentNotice({ eventId, paymentId, payload }) {
  await repo.insertPaymentEvent('mercadopago', eventId, payload);
  const payment = await providers.getPayment(paymentId);
  await applyPayment(payment);
  await repo.markPaymentEventProcessed('mercadopago', eventId);
  return payment;
}

// Libera reservas vencidas. Antes de expirar, confere no provedor se o pagamento não foi aprovado
// (aviso atrasado). Cartão ainda em análise não expira: a reserva fica até o provedor decidir.
export async function expireOrders({ limit = 50 } = {}) {
  let expired = 0;
  for (const o of await repo.findExpiredOrders(limit)) {
    try {
      if (o.payment_id) {
        const payment = await providers.getPayment(o.payment_id);
        if (PAID.includes(payment.status) || FAILED.includes(payment.status)) {
          await applyPayment(payment);
          continue;
        }
        if (o.payment_method === 'card' && STILL_PROCESSING.includes(payment.status)) continue;
      }
      if (await releaseOrder(o.id, 'expired', 'prazo de pagamento esgotado')) expired++;
    } catch (err) {
      logger.error({ orderId: o.id, err: { message: err.message } }, 'falha ao expirar pedido; nova tentativa no próximo ciclo');
    }
  }
  return expired;
}

// ---------- Consulta pública (só pelo código; sem endereço, documento ou e-mail) ----------

export async function getOrderByCode(code) {
  const found = await repo.findOrderByCode(code);
  return found ? toPublicOrder(found) : null;
}
