// Acesso ao banco de carrinho, pedidos e pagamentos. Só SQL: as regras ficam em app/checkout.app.js.
// `conn` é a conexão da transação (ou o pool `db` fora dela).
import { db } from '../../config/db.js';
import { insertSql } from '../../utils/sql.js';
import { EFFECTIVE_PRICE, visibleWhere } from './catalog.repository.js';

// Preço atual (com promoção) e disponibilidade das variantes. Com lock=true trava as variantes
// (FOR UPDATE OF v: só as linhas de product_variants, não produto/marca/categoria).
export async function findVariantsForSale(conn, ids, { includeDemo, lock = false }) {
  const [rows] = await conn.query(
    `SELECT v.id, v.product_id, v.size, v.sku, v.stock_qty - v.reserved_qty AS available_qty,
            p.name, p.slug, ${EFFECTIVE_PRICE} AS unit_price_cents
     FROM product_variants v
     JOIN products p ON p.id = v.product_id JOIN brands b ON b.id = p.brand_id JOIN categories c ON c.id = p.category_id
     WHERE v.id = ANY(?) AND v.active = 1 AND ${visibleWhere(includeDemo).join(' AND ')}
     ORDER BY v.id ${lock ? 'FOR UPDATE OF v' : ''}`,
    [ids]
  );
  return rows;
}

export async function findSetting(key) {
  const [[row]] = await db.query('SELECT setting_value FROM store_settings WHERE setting_key = ?', [key]);
  return row?.setting_value ?? null;
}

export async function findOrderCodeByIdempotencyKey(key) {
  const [[row]] = await db.query('SELECT code FROM orders WHERE idempotency_key = ?', [key]);
  return row?.code ?? null;
}

// Compra sem cadastro: o e-mail identifica o cliente; nome, documento e telefone ficam os mais recentes.
export async function upsertCustomer(conn, c) {
  const [[r]] = await conn.query(
    `INSERT INTO customers (email, name, cpf, phone) VALUES (?, ?, ?, ?)
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, cpf = EXCLUDED.cpf, phone = COALESCE(EXCLUDED.phone, customers.phone)
     RETURNING id`,
    [c.email, c.name, c.cpf, c.phone ?? null]
  );
  return r.id;
}

export const reserveVariant = (conn, variantId, qty) =>
  conn.query('UPDATE product_variants SET reserved_qty = reserved_qty + ? WHERE id = ?', [qty, variantId]);
export const releaseVariant = (conn, variantId, qty) =>
  conn.query('UPDATE product_variants SET reserved_qty = reserved_qty - ? WHERE id = ?', [qty, variantId]);
export const sellReservedVariant = (conn, variantId, qty) =>
  conn.query('UPDATE product_variants SET stock_qty = stock_qty - ?, reserved_qty = reserved_qty - ? WHERE id = ?', [qty, qty, variantId]);
export const sellVariant = (conn, variantId, qty) =>
  conn.query('UPDATE product_variants SET stock_qty = stock_qty - ? WHERE id = ?', [qty, variantId]);

export async function insertOrder(conn, row) {
  const [[r]] = await conn.query(...insertSql('orders', row));
  return r.id;
}

// Um INSERT de várias linhas: (?, ?, ...), (?, ?, ...). O carrinho tem poucos itens.
export function insertOrderItems(conn, orderId, lines) {
  const values = lines.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
  return conn.query(
    `INSERT INTO order_items (order_id, product_id, variant_id, product_name, size, sku, unit_price_cents, quantity, line_total_cents) VALUES ${values}`,
    lines.flatMap((l) => [orderId, l.productId, l.variantId, l.name, l.size, l.sku, l.unitPriceCents, l.quantity, l.lineTotalCents])
  );
}

export const insertStatusHistory = (conn, orderId, from, to, note) =>
  conn.query('INSERT INTO order_status_history (order_id, from_status, to_status, note) VALUES (?, ?, ?, ?)', [orderId, from, to, note]);

// where é sempre uma constante do código ('id' ou 'code'), nunca texto do usuário.
export async function lockOrder(conn, where, value) {
  const [[order]] = await conn.query(`SELECT * FROM orders WHERE ${where} = ? FOR UPDATE`, [value]);
  return order;
}

// Trava as variantes do pedido (ordem crescente de id) e devolve os itens.
export async function lockOrderItems(conn, orderId) {
  const [items] = await conn.query(
    `SELECT i.variant_id, i.quantity, v.stock_qty - v.reserved_qty AS available_qty
     FROM order_items i JOIN product_variants v ON v.id = i.variant_id
     WHERE i.order_id = ? ORDER BY i.variant_id FOR UPDATE OF v`,
    [orderId]
  );
  return items;
}

export async function updateOrderStatus(conn, orderId, to) {
  const stamp = to === 'paid' ? 'paid_at' : ['canceled', 'expired'].includes(to) ? 'canceled_at' : null;
  await conn.query(`UPDATE orders SET status = ?${stamp ? `, ${stamp} = NOW()` : ''} WHERE id = ?`, [to, orderId]);
}

export const upsertPayment = (conn, orderId, method, p) =>
  conn.query(
    `INSERT INTO payments (order_id, provider, provider_payment_id, method, status, status_detail, amount_cents,
       installments, card_brand, card_last4, pix_qr_code, pix_qr_code_base64, pix_expires_at)
     VALUES (?, 'mercadopago', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (provider, provider_payment_id) DO UPDATE SET status = EXCLUDED.status, status_detail = EXCLUDED.status_detail`,
    [orderId, p.providerPaymentId, method, p.status, p.statusDetail, p.amountCents,
      p.installments ?? 1, p.cardBrand, p.cardLast4, p.pixQrCode, p.pixQrCodeBase64, p.pixExpiresAt]
  );

export async function findExpiredOrders(limit) {
  const [orders] = await db.query(
    `SELECT o.id, o.payment_method,
       (SELECT p.provider_payment_id FROM payments p WHERE p.order_id = o.id ORDER BY p.id DESC LIMIT 1) AS payment_id
     FROM orders o WHERE o.status = 'pending_payment' AND o.reservation_expires_at < NOW()
     ORDER BY o.id LIMIT ?`,
    [limit]
  );
  return orders;
}

export async function findOrderByCode(code) {
  const [[o]] = await db.query('SELECT * FROM orders WHERE code = ?', [code]);
  if (!o) return null;
  const [items] = await db.query(
    'SELECT product_name, size, quantity, unit_price_cents, line_total_cents FROM order_items WHERE order_id = ? ORDER BY id', [o.id]
  );
  const [[payment]] = await db.query(
    'SELECT status, status_detail, installments, card_brand, card_last4, pix_qr_code, pix_qr_code_base64, pix_expires_at FROM payments WHERE order_id = ? ORDER BY id DESC LIMIT 1',
    [o.id]
  );
  return { order: o, items, payment };
}

export const insertPaymentEvent = (provider, eventId, payload) =>
  db.query('INSERT INTO payment_events (provider, provider_event_id, payload) VALUES (?, ?, ?) ON CONFLICT DO NOTHING', [provider, eventId, JSON.stringify(payload)]);
export const markPaymentEventProcessed = (provider, eventId) =>
  db.query('UPDATE payment_events SET processed_at = NOW() WHERE provider = ? AND provider_event_id = ?', [provider, eventId]);
