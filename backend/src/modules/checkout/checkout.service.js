// Carrinho, checkout, pedidos e pagamento.
//
// Estoque (reserva de tamanhos de product_variants):
//  * criar pedido ............ reserved_qty += qtd                  (pedido 'pending_payment')
//  * pagamento aprovado ...... stock_qty -= qtd, reserved_qty -= qtd ('paid')
//  * recusado / expirado ..... reserved_qty -= qtd                  ('canceled' / 'expired')
// Toda mudança de estoque roda em withTransaction, travando primeiro o pedido e depois as variantes
// em ordem crescente de id. Chamadas ao Mercado Pago e ao Melhor Envio ficam FORA das transações.
import { randomInt } from 'node:crypto';
import { db } from '../../config/db.js';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../utils/AppError.js';
import { withTransaction } from '../../utils/transaction.js';
import { EFFECTIVE_PRICE, visibleWhere } from '../catalog/catalog.service.js';
import { quoteShipping } from './melhorEnvio.js';
import { createPixPayment, createCardPayment, getPayment } from './mercadoPago.js';

// Integrações externas num objeto só: os testes trocam por versões falsas (nenhuma API real é chamada).
export const providers = { quoteShipping, createPixPayment, createCardPayment, getPayment };

export const RESERVATION_MINUTES = { pix: 30, card: 15 };
const includeDemo = env.APP_ENV !== 'production'; // [DEMO] nunca é vendido em produção
const PAID = ['approved'];
const FAILED = ['rejected', 'cancelled'];
const STILL_PROCESSING = ['pending', 'in_process', 'authorized', 'in_mediation'];

// ---------- Carrinho ----------

// Preço atual (com promoção) e disponibilidade de cada item. Com lock=true trava as variantes
// (FOR UPDATE OF v: só as linhas de product_variants, não produto/marca/categoria).
async function priceItems(conn, items, { lock = false } = {}) {
  const ids = items.map((i) => i.variantId);
  const [rows] = await conn.query(
    `SELECT v.id, v.product_id, v.size, v.sku, v.stock_qty - v.reserved_qty AS available_qty,
            p.name, p.slug, ${EFFECTIVE_PRICE} AS unit_price_cents
     FROM product_variants v
     JOIN products p ON p.id = v.product_id JOIN brands b ON b.id = p.brand_id JOIN categories c ON c.id = p.category_id
     WHERE v.id IN (?) AND v.active = 1 AND ${visibleWhere(includeDemo).join(' AND ')}
     ORDER BY v.id ${lock ? 'FOR UPDATE OF v' : ''}`,
    [ids]
  );
  const byId = new Map(rows.map((r) => [r.id, r]));
  const lines = items.map(({ variantId, quantity }) => {
    const r = byId.get(variantId);
    if (!r) return { variantId, quantity, available: false, notFound: true };
    return {
      variantId,
      productId: r.product_id,
      slug: r.slug,
      name: r.name,
      size: Number(r.size),
      sku: r.sku,
      quantity,
      unitPriceCents: r.unit_price_cents,
      lineTotalCents: r.unit_price_cents * quantity,
      available: r.available_qty >= quantity,
    };
  });
  const subtotalCents = lines.reduce((s, l) => s + (l.available ? l.lineTotalCents : 0), 0);
  return { lines, subtotalCents, ok: lines.every((l) => l.available) };
}

// Público: o navegador guarda só {variantId, quantity}; preço e disponibilidade vêm sempre daqui.
export async function quoteCart(items) {
  const { lines, subtotalCents, ok } = await priceItems(db, items);
  return { items: lines, subtotalCents, ok };
}

// ---------- Frete ----------

async function getSetting(key) {
  const [[row]] = await db.query('SELECT setting_value FROM store_settings WHERE setting_key = ?', [key]);
  return row?.setting_value ?? null;
}

async function originCep() {
  const cep = (await getSetting('origin_cep'))?.replace(/\D/g, '');
  if (!cep || cep.length !== 8) throw new AppError(503, 'CEP de origem da loja não configurado', { code: 'shipping_unavailable' });
  return cep;
}

export async function quoteShippingForCart({ cep, items }) {
  const cart = await priceItems(db, items);
  if (!cart.ok) throw unavailableError(cart.lines);
  const quantity = items.reduce((s, i) => s + i.quantity, 0);
  const options = await providers.quoteShipping({ fromCep: await originCep(), toCep: cep, quantity, insuranceCents: cart.subtotalCents });
  return { options, subtotalCents: cart.subtotalCents };
}

// ---------- Checkout ----------

export async function maxInstallments() {
  const n = Number(await getSetting('card_max_installments'));
  return Number.isInteger(n) && n >= 1 && n <= 12 ? n : 3;
}

const unavailableError = (lines) =>
  new AppError(409, 'Alguns itens não estão mais disponíveis', {
    code: 'items_unavailable',
    details: lines.filter((l) => !l.available).map((l) => ({ variantId: l.variantId })),
  });

// 8 caracteres sem 0/O/1/I/L (fáceis de confundir ao ditar). shortcut: colisão (1 em ~10^12) vira erro 500
// e o cliente tenta de novo; se o volume crescer muito, gerar de novo em caso de chave duplicada.
const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export function newOrderCode() {
  let s = '';
  for (let i = 0; i < 8; i++) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return `CH-${s}`;
}

async function findCodeByIdempotencyKey(key) {
  const [[row]] = await db.query('SELECT code FROM orders WHERE idempotency_key = ?', [key]);
  return row?.code ?? null;
}

export async function checkout(input) {
  // Clique duplo / reenvio: devolve o pedido que já existe, sem reservar de novo.
  const existing = await findCodeByIdempotencyKey(input.idempotencyKey);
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
    const code = await findCodeByIdempotencyKey(input.idempotencyKey);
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
  // Compra sem cadastro: o e-mail identifica o cliente; nome, CPF e telefone ficam os mais recentes.
  const [cust] = await conn.query(
    `INSERT INTO customers (email, name, cpf, phone) VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE name = VALUES(name), cpf = VALUES(cpf), phone = COALESCE(VALUES(phone), phone), id = LAST_INSERT_ID(id)`,
    [c.email, c.name, c.cpf, c.phone ?? null]
  );

  const sorted = [...input.items].sort((x, y) => x.variantId - y.variantId);
  const cart = await priceItems(conn, sorted, { lock: true });
  if (!cart.ok) throw unavailableError(cart.lines);
  for (const l of cart.lines) {
    await conn.query('UPDATE product_variants SET reserved_qty = reserved_qty + ? WHERE id = ?', [l.quantity, l.variantId]);
  }

  const code = newOrderCode();
  const totalCents = cart.subtotalCents + shipping.priceCents;
  const [ord] = await conn.query('INSERT INTO orders SET ?', [{
    code,
    customer_id: cust.insertId,
    payment_method: input.payment.method,
    subtotal_cents: cart.subtotalCents,
    shipping_cents: shipping.priceCents,
    total_cents: totalCents,
    recipient_name: a.recipientName, cep: a.cep, street: a.street, number: a.number, complement: a.complement ?? null,
    district: a.district, city: a.city, uf: a.uf,
    shipping_carrier: shipping.carrier, shipping_service: shipping.service, shipping_service_id: shipping.id, shipping_days: shipping.days,
    reservation_expires_at: expiresAt,
    idempotency_key: input.idempotencyKey,
  }]);
  await conn.query(
    `INSERT INTO order_items (order_id, product_id, variant_id, product_name, size, sku, unit_price_cents, quantity, line_total_cents) VALUES ?`,
    [cart.lines.map((l) => [ord.insertId, l.productId, l.variantId, l.name, l.size, l.sku, l.unitPriceCents, l.quantity, l.lineTotalCents])]
  );
  await addHistory(conn, ord.insertId, null, 'pending_payment', 'pedido criado, estoque reservado');
  return { id: ord.insertId, code, totalCents };
}

// ---------- Mudanças de status (todas idempotentes: o mesmo aviso duas vezes não baixa estoque duas vezes) ----------

const addHistory = (conn, orderId, from, to, note) =>
  conn.query('INSERT INTO order_status_history (order_id, from_status, to_status, note) VALUES (?, ?, ?, ?)', [orderId, from, to, note]);

async function lockOrder(conn, where, value) {
  const [[order]] = await conn.query(`SELECT * FROM orders WHERE ${where} = ? FOR UPDATE`, [value]);
  return order;
}

// Trava as variantes do pedido (ordem crescente de id) e devolve os itens.
async function lockItems(conn, orderId) {
  const [items] = await conn.query(
    `SELECT i.variant_id, i.quantity, v.stock_qty - v.reserved_qty AS available_qty
     FROM order_items i JOIN product_variants v ON v.id = i.variant_id
     WHERE i.order_id = ? ORDER BY i.variant_id FOR UPDATE OF v`,
    [orderId]
  );
  return items;
}

async function setStatus(conn, order, to, note) {
  const stamp = to === 'paid' ? 'paid_at' : ['canceled', 'expired'].includes(to) ? 'canceled_at' : null;
  await conn.query(`UPDATE orders SET status = ?${stamp ? `, ${stamp} = UTC_TIMESTAMP()` : ''} WHERE id = ?`, [to, order.id]);
  await addHistory(conn, order.id, order.status, to, note);
}

// Devolve a reserva de um pedido que ainda aguarda pagamento. Em qualquer outro status não faz nada.
async function releaseTx(conn, order, to, note) {
  if (order?.status !== 'pending_payment') return false;
  for (const i of await lockItems(conn, order.id)) {
    await conn.query('UPDATE product_variants SET reserved_qty = reserved_qty - ? WHERE id = ?', [i.quantity, i.variant_id]);
  }
  await setStatus(conn, order, to, note);
  return true;
}

export function releaseOrder(orderId, to, note) {
  return withTransaction(db, async (conn) => releaseTx(conn, await lockOrder(conn, 'id', orderId), to, note));
}

// Aplica o status de um pagamento do provedor ao pedido (resposta do cartão, aviso do webhook ou conferência).
export async function applyPayment(payment) {
  await withTransaction(db, async (conn) => {
    const order = await lockOrder(conn, 'code', payment.externalReference);
    if (!order) {
      logger.warn({ paymentId: payment.providerPaymentId }, 'pagamento sem pedido correspondente');
      return;
    }
    await conn.query(
      `INSERT INTO payments (order_id, provider, provider_payment_id, method, status, status_detail, amount_cents,
         installments, card_brand, card_last4, pix_qr_code, pix_qr_code_base64, pix_expires_at)
       VALUES (?, 'mercadopago', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE status = VALUES(status), status_detail = VALUES(status_detail)`,
      [order.id, payment.providerPaymentId, order.payment_method, payment.status, payment.statusDetail, payment.amountCents,
        payment.installments ?? 1, payment.cardBrand, payment.cardLast4, payment.pixQrCode, payment.pixQrCodeBase64, payment.pixExpiresAt]
    );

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
      await addHistory(conn, order.id, order.status, order.status, `ATENÇÃO: pago ${payment.amountCents} centavos, pedido ${order.total_cents}`);
      return;
    }

    const items = await lockItems(conn, order.id);
    if (order.status === 'pending_payment') {
      for (const i of items) {
        await conn.query('UPDATE product_variants SET stock_qty = stock_qty - ?, reserved_qty = reserved_qty - ? WHERE id = ?',
          [i.quantity, i.quantity, i.variant_id]);
      }
      await setStatus(conn, order, 'paid', `pagamento aprovado (${payment.providerPaymentId})`);
      return;
    }
    // Aprovado DEPOIS de expirar/cancelar (raro: ex. cartão em análise antifraude). A reserva já foi devolvida,
    // então só baixa se ainda houver o par; senão fica registrado para a loja reembolsar.
    if (items.every((i) => i.available_qty >= i.quantity)) {
      for (const i of items) {
        await conn.query('UPDATE product_variants SET stock_qty = stock_qty - ? WHERE id = ?', [i.quantity, i.variant_id]);
      }
      await setStatus(conn, order, 'paid', `pagamento aprovado após ${order.status} (${payment.providerPaymentId})`);
    } else {
      logger.error({ order: order.code }, 'pagamento aprovado sem estoque: reembolsar');
      await addHistory(conn, order.id, order.status, order.status, `ATENÇÃO: pago após ${order.status} e sem estoque; reembolsar ${payment.providerPaymentId}`);
    }
  });
}

// Libera reservas vencidas. Antes de expirar, confere no provedor se o pagamento não foi aprovado
// (aviso atrasado). Cartão ainda em análise não expira: a reserva fica até o provedor decidir.
export async function expireOrders({ limit = 50 } = {}) {
  const [orders] = await db.query(
    `SELECT o.id, o.payment_method,
       (SELECT p.provider_payment_id FROM payments p WHERE p.order_id = o.id ORDER BY p.id DESC LIMIT 1) AS payment_id
     FROM orders o WHERE o.status = 'pending_payment' AND o.reservation_expires_at < UTC_TIMESTAMP()
     ORDER BY o.id LIMIT ?`,
    [limit]
  );
  let expired = 0;
  for (const o of orders) {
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

// ---------- Consulta pública (só pelo código; sem endereço, CPF ou e-mail) ----------

export async function getOrderByCode(code) {
  const [[o]] = await db.query('SELECT * FROM orders WHERE code = ?', [code]);
  if (!o) return null;
  const [items] = await db.query(
    'SELECT product_name, size, quantity, unit_price_cents, line_total_cents FROM order_items WHERE order_id = ? ORDER BY id', [o.id]
  );
  const [[pay]] = await db.query(
    'SELECT status, status_detail, installments, card_brand, card_last4, pix_qr_code, pix_qr_code_base64, pix_expires_at FROM payments WHERE order_id = ? ORDER BY id DESC LIMIT 1',
    [o.id]
  );
  return {
    code: o.code,
    status: o.status,
    paymentMethod: o.payment_method,
    subtotalCents: o.subtotal_cents,
    shippingCents: o.shipping_cents,
    discountCents: o.discount_cents,
    totalCents: o.total_cents,
    reservationExpiresAt: o.reservation_expires_at,
    items: items.map((i) => ({
      name: i.product_name, size: Number(i.size), quantity: i.quantity, unitPriceCents: i.unit_price_cents, lineTotalCents: i.line_total_cents,
    })),
    shipping: { carrier: o.shipping_carrier, service: o.shipping_service, days: o.shipping_days, trackingCode: o.tracking_code },
    payment: pay ? {
      status: pay.status,
      statusDetail: pay.status_detail,
      installments: pay.installments,
      card: pay.card_last4 ? { brand: pay.card_brand, last4: pay.card_last4 } : null,
      // QR code só enquanto o pedido aguarda pagamento
      pix: o.status === 'pending_payment' && pay.pix_qr_code
        ? { qrCode: pay.pix_qr_code, qrCodeBase64: pay.pix_qr_code_base64, expiresAt: pay.pix_expires_at }
        : null,
    } : null,
  };
}
