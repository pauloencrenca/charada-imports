import { assertPoolIsTestDatabase } from './helpers/require-test-env.js'; // sempre o primeiro import
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { db } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { escapeLike, insertSql } from '../src/utils/sql.js';
import { hashPassword } from '../src/utils/password.js';

await assertPoolIsTestDatabase(db);

// Pedidos no painel contra o Postgres de testes (charada_test). Cria os pedidos direto no banco e limpa só o que criou.
const app = createApp();
const TAG = `zz-pedidos-${process.pid}-${Date.now()}`;
const EMAIL = `${TAG}@teste.local`;
const PASSWORD = 'senha-muito-segura-1';
const ids = { admin: null, brand: null, category: null, product: null, variant: null, customer: null, orders: [] };
let cookie;

const insert = async (table, row) => (await db.query(...insertSql(table, row)))[0][0].id;
const get = (url) => request(app).get(url).set('Cookie', cookie);
const patch = (url, body) => request(app).patch(url).set('Cookie', cookie).send(body);
const variant = async () => (await db.query('SELECT stock_qty, reserved_qty FROM product_variants WHERE id = ?', [ids.variant]))[0][0];

async function order(status, code) {
  const id = await insert('orders', {
    code, customer_id: ids.customer, status, payment_method: 'pix', subtotal_cents: 10000, shipping_cents: 2000, total_cents: 12000,
    recipient_name: 'Maria Teste', cep: '01310100', street: 'Av. Paulista', number: '1000', district: 'Bela Vista', city: 'São Paulo', uf: 'SP',
    shipping_carrier: 'Correios', shipping_service: 'PAC', shipping_service_id: '1', shipping_days: 5,
    reservation_expires_at: new Date(Date.now() + 30 * 60_000), idempotency_key: randomUUID(),
  });
  await insert('order_items', {
    order_id: id, product_id: ids.product, variant_id: ids.variant, product_name: `${TAG} Tênis`, size: 40,
    unit_price_cents: 10000, quantity: 1, line_total_cents: 10000,
  });
  ids.orders.push(id);
  return id;
}

before(async () => {
  ids.admin = await insert('admin_users', { email: EMAIL, password_hash: await hashPassword(PASSWORD) });
  ids.brand = await insert('brands', { name: TAG, slug: `${TAG}-marca` });
  ids.category = await insert('categories', { name: TAG, slug: `${TAG}-cat` });
  ids.product = await insert('products', {
    name: `${TAG} Tênis`, slug: `${TAG}-tenis`, brand_id: ids.brand, category_id: ids.category, price_cents: 10000, status: 'active',
  });
  ids.variant = await insert('product_variants', { product_id: ids.product, size: 40, stock_qty: 3, reserved_qty: 1 });
  ids.customer = await insert('customers', { email: EMAIL, name: 'Maria Teste', cpf: '52998224725', phone: '11987654321' });
  const res = await request(app).post('/api/admin/auth/login').send({ email: EMAIL, password: PASSWORD });
  assert.equal(res.status, 200);
  cookie = res.headers['set-cookie'];
});

after(async () => {
  try {
    if (ids.orders.length) {
      await db.query('DELETE FROM order_status_history WHERE order_id = ANY(?)', [ids.orders]);
      await db.query('DELETE FROM order_items WHERE order_id = ANY(?)', [ids.orders]);
      await db.query('DELETE FROM orders WHERE id = ANY(?)', [ids.orders]);
    }
    await db.query('DELETE FROM customers WHERE id = ? AND email = ?', [ids.customer, EMAIL]);
    await db.query('DELETE FROM product_variants WHERE product_id = ?', [ids.product]);
    await db.query('DELETE FROM products WHERE id = ? AND slug LIKE ?', [ids.product, `${escapeLike(TAG)}%`]);
    await db.query('DELETE FROM categories WHERE id = ?', [ids.category]);
    await db.query('DELETE FROM brands WHERE id = ?', [ids.brand]);
    await db.query('DELETE FROM audit_logs WHERE admin_user_id = ?', [ids.admin]);
    await db.query('DELETE FROM admin_sessions WHERE admin_user_id = ?', [ids.admin]).catch(() => {});
    await db.query('DELETE FROM admin_users WHERE id = ? AND email = ?', [ids.admin, EMAIL]);
  } finally {
    await db.end();
  }
});

test('sem login a lista de pedidos responde 401', async () => {
  assert.equal((await request(app).get('/api/admin/orders')).status, 401);
});

test('lista, filtra por status, busca por código e mostra o pedido completo', async () => {
  const pago = await order('paid', 'CH-ZZPAGO01');
  await order('pending_payment', 'CH-ZZPEND01');

  const busca = await get('/api/admin/orders?q=CH-ZZPAGO01');
  assert.equal(busca.status, 200);
  assert.deepEqual(busca.body.items.map((o) => o.code), ['CH-ZZPAGO01']);
  assert.equal(busca.body.items[0].customerEmail, EMAIL);
  assert.ok(busca.body.counts.paid >= 1);

  const pagos = await get('/api/admin/orders?status=paid');
  assert.ok(pagos.body.items.every((o) => o.status === 'paid'));

  const det = await get(`/api/admin/orders/${pago}`);
  assert.equal(det.status, 200);
  assert.equal(det.body.customer.document, '52998224725');
  assert.equal(det.body.address.street, 'Av. Paulista');
  assert.equal(det.body.items[0].size, 40);

  assert.equal((await get('/api/admin/orders?status=xyz')).status, 400);
  assert.equal((await get('/api/admin/orders/999999999')).status, 404);
});

test('enviar exige rastreio, só sai de "pago" e depois vira entregue; tudo vai para histórico e auditoria', async () => {
  const id = await order('paid', 'CH-ZZENVI01');
  assert.equal((await patch(`/api/admin/orders/${id}/status`, { status: 'shipped' })).status, 400);
  assert.equal((await patch(`/api/admin/orders/${id}/status`, { status: 'delivered' })).status, 400);

  const env = await patch(`/api/admin/orders/${id}/status`, { status: 'shipped', trackingCode: 'aa123456789br' });
  assert.equal(env.status, 200);
  assert.equal(env.body.status, 'shipped');
  assert.equal(env.body.shipping.trackingCode, 'AA123456789BR');
  assert.match(env.body.history[0].note, /AA123456789BR/);

  const corrige = await patch(`/api/admin/orders/${id}/status`, { status: 'shipped', trackingCode: 'BB123456789BR' });
  assert.equal(corrige.body.shipping.trackingCode, 'BB123456789BR');

  const entregue = await patch(`/api/admin/orders/${id}/status`, { status: 'delivered' });
  assert.equal(entregue.body.status, 'delivered');
  assert.equal((await patch(`/api/admin/orders/${id}/status`, { status: 'canceled' })).status, 400);

  const [[log]] = await db.query("SELECT details FROM audit_logs WHERE admin_user_id = ? AND action = 'order.status' AND entity_id = ? ORDER BY id DESC LIMIT 1", [ids.admin, String(id)]);
  assert.equal(log.details.para, 'delivered');

  // A página pública do pedido mostra o rastreio.
  const pub = await request(app).get('/api/orders/CH-ZZENVI01');
  assert.equal(pub.body.shipping.trackingCode, 'BB123456789BR');
});

test('cancelar pedido que aguarda pagamento devolve a reserva; pedido pago não pode ser cancelado pelo painel', async () => {
  const id = await order('pending_payment', 'CH-ZZCANC01');
  const antes = await variant();
  const res = await patch(`/api/admin/orders/${id}/status`, { status: 'canceled', note: 'cliente desistiu' });
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'canceled');
  assert.equal(res.body.history[0].note, 'pelo painel: cliente desistiu');
  const depois = await variant();
  assert.equal(depois.reserved_qty, antes.reserved_qty - 1);
  assert.equal(depois.stock_qty, antes.stock_qty);

  const pago = await order('paid', 'CH-ZZCANC02');
  assert.equal((await patch(`/api/admin/orders/${pago}/status`, { status: 'canceled' })).status, 400);
});
