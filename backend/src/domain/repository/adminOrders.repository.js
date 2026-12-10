// Acesso ao banco dos pedidos para o painel (dados completos: cliente, endereço, pagamentos e histórico).
import { db } from '../../config/db.js';
import { searchSql, searchPattern } from '../../utils/sql.js';

export async function findAdminOrders({ status, q, page, pageSize }) {
  const where = [];
  const params = [];
  if (status) { where.push('o.status = ?'); params.push(status); }
  if (q) {
    const like = searchPattern(q);
    where.push(`(${['o.code', 'c.name', 'c.email', 'o.recipient_name'].map(searchSql).join(' OR ')})`);
    params.push(like, like, like, like);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const from = 'FROM orders o JOIN customers c ON c.id = o.customer_id';
  const [[{ total }]] = await db.query(`SELECT COUNT(*) AS total ${from} ${whereSql}`, params);
  const [rows] = await db.query(
    `SELECT o.id, o.code, o.status, o.payment_method, o.total_cents, o.created_at, o.city, o.uf, o.tracking_code,
       c.name AS customer_name, c.email AS customer_email,
       (SELECT COALESCE(SUM(i.quantity), 0) FROM order_items i WHERE i.order_id = o.id) AS item_count
     ${from} ${whereSql} ORDER BY o.id DESC LIMIT ? OFFSET ?`,
    [...params, pageSize, (page - 1) * pageSize]
  );
  return { rows, total };
}

export async function countOrdersByStatus() {
  const [rows] = await db.query('SELECT status, COUNT(*) AS n FROM orders GROUP BY status');
  return Object.fromEntries(rows.map((r) => [r.status, Number(r.n)]));
}

export async function findAdminOrder(id) {
  const [[o]] = await db.query(
    `SELECT o.*, c.name AS customer_name, c.email AS customer_email, c.cpf AS customer_document, c.phone AS customer_phone
     FROM orders o JOIN customers c ON c.id = o.customer_id WHERE o.id = ?`,
    [id]
  );
  if (!o) return null;
  const [items] = await db.query(
    `SELECT i.product_id, i.product_name, i.size, i.sku, i.quantity, i.unit_price_cents, i.line_total_cents, p.slug
     FROM order_items i LEFT JOIN products p ON p.id = i.product_id WHERE i.order_id = ? ORDER BY i.id`,
    [id]
  );
  const [payments] = await db.query(
    `SELECT provider_payment_id, method, status, status_detail, amount_cents, installments, card_brand, card_last4, created_at
     FROM payments WHERE order_id = ? ORDER BY id DESC`,
    [id]
  );
  const [history] = await db.query(
    'SELECT from_status, to_status, note, created_at FROM order_status_history WHERE order_id = ? ORDER BY id DESC',
    [id]
  );
  return { order: o, items, payments, history };
}

export const setTrackingCode = (conn, orderId, trackingCode) =>
  conn.query('UPDATE orders SET tracking_code = ? WHERE id = ?', [trackingCode, orderId]);
