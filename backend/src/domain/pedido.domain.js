// Regras puras do pedido (sem banco e sem APIs externas).
//
// Estoque (reserva de tamanhos de product_variants):
//  * criar pedido ............ reserved_qty += qtd                  (pedido 'pending_payment')
//  * pagamento aprovado ...... stock_qty -= qtd, reserved_qty -= qtd ('paid')
//  * recusado / expirado ..... reserved_qty -= qtd                  ('canceled' / 'expired')
import { randomInt } from 'node:crypto';
import { AppError } from '../utils/AppError.js';

export const RESERVATION_MINUTES = { pix: 30, card: 15 };
export const PAID = ['approved'];
export const FAILED = ['rejected', 'cancelled'];
export const STILL_PROCESSING = ['pending', 'in_process', 'authorized', 'in_mediation'];

// 8 caracteres sem 0/O/1/I/L (fáceis de confundir ao ditar). shortcut: colisão (1 em ~10^12) vira erro 500
// e o cliente tenta de novo; se o volume crescer muito, gerar de novo em caso de chave duplicada.
const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export function newOrderCode() {
  let s = '';
  for (let i = 0; i < 8; i++) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return `CH-${s}`;
}

// Linhas do carrinho a partir das variantes do banco: preço sempre do servidor, nunca do navegador.
export function priceLines(items, rows) {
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

export const unavailableError = (lines) =>
  new AppError(409, 'Alguns itens não estão mais disponíveis', {
    code: 'items_unavailable',
    details: lines.filter((l) => !l.available).map((l) => ({ variantId: l.variantId })),
  });

// Resposta pública do pedido (só pelo código; sem endereço, documento ou e-mail).
export function toPublicOrder({ order: o, items, payment: pay }) {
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

// O que o painel pode fazer com um pedido, a partir de cada status. Pagamento aprovado/recusado/reembolsado
// só muda pelo Mercado Pago (webhook); o painel cuida do envio e do cancelamento de quem não pagou.
export const ADMIN_TRANSITIONS = {
  pending_payment: ['canceled'],
  paid: ['shipped'],
  shipped: ['shipped', 'delivered'], // shipped -> shipped corrige o código de rastreio
};

export function assertAdminTransition(from, to, trackingCode) {
  if (!ADMIN_TRANSITIONS[from]?.includes(to)) {
    throw AppError.badRequest(`Não é possível passar um pedido de "${from}" para "${to}" pelo painel`);
  }
  if (to === 'shipped' && !trackingCode) throw AppError.badRequest('Informe o código de rastreio para marcar como enviado');
}
