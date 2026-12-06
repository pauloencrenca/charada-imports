// Pedidos no painel: listar, ver tudo de um pedido e registrar envio, entrega ou cancelamento.
// Toda mudança vai para o histórico do pedido e para a auditoria, na mesma transação.
import { db } from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import { withTransaction } from '../utils/transaction.js';
import { assertAdminTransition } from '../domain/pedido.domain.js';
import * as repo from '../domain/repository/adminOrders.repository.js';
import { lockOrder } from '../domain/repository/checkout.repository.js';
import { releaseTx, setStatus } from './checkout.app.js';
import { recordAudit } from './audit.app.js';

const PAGE_SIZE = 50;

export async function listAdminOrders({ status, q, page = 1 }) {
  const [{ rows, total }, counts] = await Promise.all([
    repo.findAdminOrders({ status, q, page, pageSize: PAGE_SIZE }),
    repo.countOrdersByStatus(),
  ]);
  return {
    items: rows.map((r) => ({
      id: r.id, code: r.code, status: r.status, paymentMethod: r.payment_method, totalCents: r.total_cents,
      createdAt: r.created_at, city: r.city, uf: r.uf, trackingCode: r.tracking_code,
      customerName: r.customer_name, customerEmail: r.customer_email, itemCount: Number(r.item_count),
    })),
    page, totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)), total, counts,
  };
}

export async function getAdminOrder(id) {
  const found = await repo.findAdminOrder(id);
  if (!found) throw AppError.notFound('Pedido não encontrado');
  const { order: o, items, payments, history } = found;
  return {
    id: o.id, code: o.code, status: o.status, paymentMethod: o.payment_method,
    subtotalCents: o.subtotal_cents, shippingCents: o.shipping_cents, discountCents: o.discount_cents, totalCents: o.total_cents,
    createdAt: o.created_at, paidAt: o.paid_at, canceledAt: o.canceled_at, reservationExpiresAt: o.reservation_expires_at,
    customer: { name: o.customer_name, email: o.customer_email, document: o.customer_document, phone: o.customer_phone },
    address: {
      recipientName: o.recipient_name, cep: o.cep, street: o.street, number: o.number, complement: o.complement,
      district: o.district, city: o.city, uf: o.uf,
    },
    shipping: { carrier: o.shipping_carrier, service: o.shipping_service, days: o.shipping_days, trackingCode: o.tracking_code },
    items: items.map((i) => ({
      productId: i.product_id, slug: i.slug, name: i.product_name, size: Number(i.size), sku: i.sku,
      quantity: i.quantity, unitPriceCents: i.unit_price_cents, lineTotalCents: i.line_total_cents,
    })),
    payments: payments.map((p) => ({
      id: p.provider_payment_id, method: p.method, status: p.status, statusDetail: p.status_detail, amountCents: p.amount_cents,
      installments: p.installments, card: p.card_last4 ? { brand: p.card_brand, last4: p.card_last4 } : null, createdAt: p.created_at,
    })),
    history: history.map((h) => ({ from: h.from_status, to: h.to_status, note: h.note, createdAt: h.created_at })),
  };
}

// to: 'shipped' (com trackingCode), 'delivered' ou 'canceled' (só de quem ainda não pagou: devolve a reserva).
export async function updateOrderStatus(id, { status: to, trackingCode, note }, ctx) {
  await withTransaction(db, async (conn) => {
    const order = await lockOrder(conn, 'id', id);
    if (!order) throw AppError.notFound('Pedido não encontrado');
    assertAdminTransition(order.status, to, trackingCode);
    const text = ['pelo painel', note].filter(Boolean).join(': ');
    if (to === 'canceled') {
      await releaseTx(conn, order, 'canceled', text);
    } else {
      if (to === 'shipped') await repo.setTrackingCode(conn, id, trackingCode);
      const historyNote = to === 'shipped' ? `${text} (rastreio ${trackingCode})` : text;
      await setStatus(conn, order, to, historyNote);
    }
    await recordAudit(conn, ctx, 'order.status', 'order', id, {
      code: order.code, de: order.status, para: to, ...(trackingCode ? { rastreio: trackingCode } : {}), ...(note ? { motivo: note } : {}),
    });
  });
  return getAdminOrder(id);
}
