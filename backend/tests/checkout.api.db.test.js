import { assertPoolIsTestDatabase } from './helpers/require-test-env.js'; // sempre o primeiro import
import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import request from 'supertest';
import { db } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { escapeLike, insertSql } from '../src/utils/sql.js';
import { providers, expireOrders } from '../src/app/checkout.app.js';
import { cepProvider } from '../src/app/cep.app.js';

await assertPoolIsTestDatabase(db);

// Checkout contra o Postgres de testes (charada_test). Mercado Pago e Melhor Envio são trocados por versões falsas:
// nenhuma API externa é chamada.
const app = createApp();
const TAG = `zz-test-${process.pid}-${Date.now()}`;
const EMAIL = `${TAG}@exemplo.com`;
const SECRET = 'segredo-webhook-teste';
const created = { brands: [], categories: [], products: [], variants: {}, originCep: false };

// ---- provedores falsos ----
const fakePayments = new Map(); // providerPaymentId -> pagamento
let cardResult = 'approved';
let nextId = 1;
function fakePayment(order, method, status) {
  const p = {
    providerPaymentId: `${TAG}-${nextId++}`, status, statusDetail: null, externalReference: order.code,
    amountCents: order.totalCents, installments: 1, cardBrand: method === 'card' ? 'visa' : null,
    cardLast4: method === 'card' ? '4242' : null, pixQrCode: method === 'pix' ? '00020126-copia-e-cola' : null,
    pixQrCodeBase64: null, pixExpiresAt: null,
  };
  fakePayments.set(p.providerPaymentId, p);
  return p;
}
providers.quoteShipping = async () => [{ id: '1', carrier: 'Correios', service: 'PAC', priceCents: 2000, days: 5 }];
providers.createPixPayment = async ({ order }) => fakePayment(order, 'pix', 'pending');
providers.createCardPayment = async ({ order }) => fakePayment(order, 'card', cardResult);
providers.getPayment = async (id) => fakePayments.get(id);

async function insert(table, row) {
  const [[r]] = await db.query(...insertSql(table, row));
  return r.id;
}
const variant = async (name) => {
  const [[v]] = await db.query('SELECT stock_qty, reserved_qty FROM product_variants WHERE id = ?', [created.variants[name]]);
  return v;
};
const orderRow = async (code) => (await db.query('SELECT * FROM orders WHERE code = ?', [code]))[0][0];

function body(items, payment = { method: 'pix' }) {
  return {
    idempotencyKey: randomUUID(),
    items,
    customer: { name: 'Maria Teste', email: EMAIL, cpf: '529.982.247-25', phone: '(11) 98765-4321' },
    address: { recipientName: 'Maria Teste', cep: '01310-100', street: 'Av. Paulista', number: '1000', district: 'Bela Vista', city: 'São Paulo', uf: 'sp' },
    shippingServiceId: '1',
    payment,
  };
}
const item = (name, quantity = 1) => ({ variantId: created.variants[name], quantity });
const checkout = (b) => request(app).post('/api/checkout').send(b);

function webhook(paymentId, { secret = SECRET } = {}) {
  const ts = '1700000000';
  const requestId = randomUUID();
  const v1 = createHmac('sha256', secret).update(`id:${paymentId.toLowerCase()};request-id:${requestId};ts:${ts};`).digest('hex');
  return request(app)
    .post(`/api/payments/webhook/mercadopago?data.id=${encodeURIComponent(paymentId)}&type=payment`)
    .set('x-signature', `ts=${ts},v1=${v1}`)
    .set('x-request-id', requestId)
    .send({ id: `${TAG}-evt-${randomUUID()}`, type: 'payment', data: { id: paymentId } });
}

before(async () => {
  env.MP_WEBHOOK_SECRET = SECRET;
  const [r] = await db.query("INSERT INTO store_settings (setting_key, setting_value) VALUES ('origin_cep', '01001000') ON CONFLICT DO NOTHING");
  created.originCep = r.affectedRows === 1;
  created.brands.push(await insert('brands', { name: TAG, slug: `${TAG}-marca` }));
  created.categories.push(await insert('categories', { name: TAG, slug: `${TAG}-cat` }));
  const p = await insert('products', {
    name: `${TAG} Tênis`, slug: `${TAG}-tenis`, brand_id: created.brands[0], category_id: created.categories[0],
    price_cents: 20000, promo_price_cents: 15000, status: 'active',
  });
  const draft = await insert('products', {
    name: `${TAG} Rascunho`, slug: `${TAG}-rascunho`, brand_id: created.brands[0], category_id: created.categories[0],
    price_cents: 10000, status: 'draft',
  });
  created.products.push(p, draft);
  const sizes = { pix: 38, race: 39, idem: 40, card: 41, rejected: 42, expire: 43, mismatch: 44, multi: 45, multi2: 46, cnpj: 47 };
  for (const [name, size] of Object.entries(sizes)) {
    created.variants[name] = await insert('product_variants', { product_id: p, size, stock_qty: name === 'multi' ? 3 : 1 });
  }
  created.variants.draft = await insert('product_variants', { product_id: draft, size: 40, stock_qty: 5 });
});

beforeEach(() => { cardResult = 'approved'; });

after(async () => {
  try {
    const [orders] = await db.query(
      'SELECT o.id FROM orders o JOIN customers c ON c.id = o.customer_id WHERE c.email = ?', [EMAIL]
    );
    const ids = orders.map((o) => o.id);
    if (ids.length) {
      await db.query('DELETE FROM order_status_history WHERE order_id = ANY(?)', [ids]);
      await db.query('DELETE FROM payments WHERE order_id = ANY(?)', [ids]);
      await db.query('DELETE FROM order_items WHERE order_id = ANY(?)', [ids]);
      await db.query('DELETE FROM orders WHERE id = ANY(?)', [ids]);
    }
    await db.query('DELETE FROM customers WHERE email = ?', [EMAIL]);
    await db.query('DELETE FROM payment_events WHERE provider_event_id LIKE ?', [`${escapeLike(TAG)}%`]);
    if (created.products.length) {
      await db.query('DELETE FROM product_variants WHERE product_id = ANY(?)', [created.products]);
      await db.query('DELETE FROM products WHERE id = ANY(?) AND slug LIKE ?', [created.products, `${escapeLike(TAG)}%`]);
    }
    await db.query('DELETE FROM categories WHERE id = ANY(?) AND slug LIKE ?', [created.categories, `${escapeLike(TAG)}%`]);
    await db.query('DELETE FROM brands WHERE id = ANY(?) AND slug LIKE ?', [created.brands, `${escapeLike(TAG)}%`]);
    if (created.originCep) await db.query("DELETE FROM store_settings WHERE setting_key = 'origin_cep' AND setting_value = '01001000'");
  } finally {
    await db.end();
  }
});

test('carrinho: preço vem do banco (promoção), indisponível e inexistente são apontados', async () => {
  const res = await request(app).post('/api/cart/quote').send({
    items: [item('multi', 2), item('pix', 2), item('draft'), { variantId: 999999999, quantity: 1 }],
  });
  assert.equal(res.status, 200);
  const [multi, pix, draft, missing] = res.body.items;
  assert.equal(multi.unitPriceCents, 15000);
  assert.equal(multi.lineTotalCents, 30000);
  assert.equal(multi.available, true);
  assert.equal(pix.available, false); // só 1 em estoque
  assert.equal(draft.available, false); // produto em rascunho não é vendido
  assert.equal(missing.notFound, true);
  assert.equal(res.body.ok, false);
  assert.equal(res.body.subtotalCents, 30000);
  assert.equal('stock_qty' in multi || 'availableQty' in multi, false); // nunca expõe quantidades
});

test('carrinho: tamanho repetido e quantidade acima do limite são recusados', async () => {
  const dup = await request(app).post('/api/cart/quote').send({ items: [item('multi'), item('multi')] });
  assert.equal(dup.status, 400);
  const many = await request(app).post('/api/cart/quote').send({ items: [item('multi', 6)] });
  assert.equal(many.status, 400);
});

test('checkout Pix: reserva o estoque, calcula total com frete e devolve o QR code', async () => {
  // Valores e status enviados pelo navegador são ignorados: preço, frete e total vêm do servidor.
  const tampered = body([{ ...item('pix'), unitPriceCents: 1 }]);
  const res = await checkout({ ...tampered, totalCents: 1, subtotalCents: 1, shippingCents: 0, discountCents: 99999, status: 'paid' });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.match(res.body.code, /^CH-[0-9A-Z]{8}$/);
  assert.equal(res.body.status, 'pending_payment');
  assert.equal(res.body.subtotalCents, 15000);
  assert.equal(res.body.shippingCents, 2000);
  assert.equal(res.body.discountCents, 750); // 5% no Pix, sobre os produtos
  assert.equal(res.body.totalCents, 16250);
  assert.equal(res.body.payment.pix.qrCode, '00020126-copia-e-cola');
  assert.deepEqual(await variant('pix'), { stock_qty: 1, reserved_qty: 1 });
  assert.equal(res.body.cpf, undefined); // consulta pública sem dados pessoais
  const o = await orderRow(res.body.code);
  assert.equal(o.uf, 'SP');
  assert.equal(o.cep, '01310100');

  // Voltar à página do pedido (como depois do "sucesso") não muda nada: só o aviso do Mercado Pago marca pago.
  const back = await request(app).get(`/api/orders/${res.body.code}`);
  assert.equal(back.body.status, 'pending_payment');
  assert.equal((await orderRow(res.body.code)).discount_cents, 750); // o do servidor, não os 99999 enviados

  // Reservado: outro cliente não consegue comprar o mesmo par
  const other = await checkout(body([item('pix')]));
  assert.equal(other.status, 409);
});

test('dois checkouts ao mesmo tempo pelo último par: só um consegue', async () => {
  const results = await Promise.all([checkout(body([item('race')])), checkout(body([item('race')]))]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  assert.deepEqual(await variant('race'), { stock_qty: 1, reserved_qty: 1 });
});

test('mesma chave de idempotência (clique duplo) devolve o mesmo pedido e reserva uma vez só', async () => {
  const b = body([item('idem')]);
  const [a, c] = await Promise.all([checkout(b), checkout(b)]);
  assert.equal(a.status, 201);
  assert.equal(c.status, 201);
  assert.equal(a.body.code, c.body.code);
  assert.deepEqual(await variant('idem'), { stock_qty: 1, reserved_qty: 1 });
});

test('aviso de pagamento aprovado baixa o estoque uma única vez, mesmo repetido', async () => {
  const res = await checkout(body([item('multi', 2)]));
  assert.equal(res.status, 201);
  assert.deepEqual(await variant('multi'), { stock_qty: 3, reserved_qty: 2 });
  const o = await orderRow(res.body.code);
  const [[pay]] = await db.query('SELECT provider_payment_id FROM payments WHERE order_id = ?', [o.id]);
  fakePayments.get(pay.provider_payment_id).status = 'approved';

  assert.equal((await webhook(pay.provider_payment_id)).status, 200);
  assert.equal((await webhook(pay.provider_payment_id)).status, 200); // repetido
  assert.deepEqual(await variant('multi'), { stock_qty: 1, reserved_qty: 0 });
  const after = await request(app).get(`/api/orders/${res.body.code}`);
  assert.equal(after.body.status, 'paid');
  assert.equal(after.body.payment.pix, null); // QR code some depois de pago
});

test('aviso com assinatura inválida é recusado e não muda nada', async () => {
  const res = await webhook('qualquer', { secret: 'errado' });
  assert.equal(res.status, 401);
});

test('cartão aprovado: pedido pago na hora', async () => {
  const res = await checkout(body([item('card')], { method: 'card', token: 'tok', paymentMethodId: 'visa', installments: 3 }));
  assert.equal(res.status, 201);
  assert.equal(res.body.status, 'paid');
  assert.deepEqual(res.body.payment.card, { brand: 'visa', last4: '4242' });
  assert.deepEqual(await variant('card'), { stock_qty: 0, reserved_qty: 0 });
});

test('cartão recusado: pedido cancelado e o par volta à venda', async () => {
  cardResult = 'rejected';
  const res = await checkout(body([item('rejected')], { method: 'card', token: 'tok', paymentMethodId: 'visa', installments: 1 }));
  assert.equal(res.status, 201);
  assert.equal(res.body.status, 'canceled');
  assert.deepEqual(await variant('rejected'), { stock_qty: 1, reserved_qty: 0 });
});

test('parcelas acima do limite da loja são recusadas sem reservar', async () => {
  const res = await checkout(body([item('rejected')], { method: 'card', token: 'tok', paymentMethodId: 'visa', installments: 12 }));
  assert.equal(res.status, 400);
  assert.deepEqual(await variant('rejected'), { stock_qty: 1, reserved_qty: 0 });
});

test('Pix vencido e não pago: reserva liberada e pedido expirado', async () => {
  const res = await checkout(body([item('expire')]));
  await db.query("UPDATE orders SET reservation_expires_at = NOW() - INTERVAL '1 minute' WHERE code = ?", [res.body.code]);
  await expireOrders();
  assert.equal((await orderRow(res.body.code)).status, 'expired');
  assert.deepEqual(await variant('expire'), { stock_qty: 1, reserved_qty: 0 });
});

test('valor pago diferente do total não marca o pedido como pago', async () => {
  const res = await checkout(body([item('mismatch')]));
  const o = await orderRow(res.body.code);
  const [[pay]] = await db.query('SELECT provider_payment_id FROM payments WHERE order_id = ?', [o.id]);
  Object.assign(fakePayments.get(pay.provider_payment_id), { status: 'approved', amountCents: 100 });
  assert.equal((await webhook(pay.provider_payment_id)).status, 200);
  assert.equal((await orderRow(res.body.code)).status, 'pending_payment');
  assert.deepEqual(await variant('mismatch'), { stock_qty: 1, reserved_qty: 1 });
});

test('falha ao criar o pagamento devolve a reserva', async () => {
  const original = providers.createPixPayment;
  providers.createPixPayment = async () => { throw new Error('fora do ar'); };
  try {
    const res = await checkout(body([item('multi2')]));
    assert.equal(res.status, 500);
  } finally {
    providers.createPixPayment = original;
  }
  assert.deepEqual(await variant('multi2'), { stock_qty: 1, reserved_qty: 0 });
});

test('checkout recusa CPF/CNPJ, celular, CEP e número inválidos sem reservar nada', async () => {
  const before = await variant('multi');
  const cases = [
    ['cpf', (b) => { b.customer.cpf = '529.982.247-24'; }],
    ['cpf com letra', (b) => { b.customer.cpf = '5299822472A'; }],
    ['cnpj errado', (b) => { b.customer.cpf = '12.ABC.345/01DE-36'; }],
    ['celular com letra', (b) => { b.customer.phone = '11 9abc-4321'; }],
    ['celular curto', (b) => { b.customer.phone = '98765-4321'; }],
    ['cep com letra', (b) => { b.address.cep = '0131A-100'; }],
    ['cep curto', (b) => { b.address.cep = '0131-100'; }],
    ['número com texto', (b) => { b.address.number = 'mil'; }],
  ];
  for (const [label, change] of cases) {
    const b = body([item('multi')]);
    change(b);
    const res = await checkout(b);
    assert.equal(res.status, 400, label);
  }
  assert.deepEqual(await variant('multi'), before);
});

test('checkout aceita CNPJ alfanumérico e celular vazio', async () => {
  const b = body([item('cnpj')]);
  b.customer.cpf = '12.abc.345/01de-35';
  b.customer.phone = '';
  const res = await checkout(b);
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const [[c]] = await db.query('SELECT cpf FROM customers WHERE email = ?', [EMAIL]);
  assert.equal(c.cpf, '12ABC34501DE35');
});

test('consulta de CEP: existe, não existe e formato inválido', async () => {
  cepProvider.fetchCep = async (cep) => (cep === '01310100'
    ? { logradouro: 'Avenida Paulista', bairro: 'Bela Vista', localidade: 'São Paulo', uf: 'SP' } : null);
  const ok = await request(app).get('/api/cep/01310-100');
  assert.equal(ok.status, 200);
  assert.deepEqual(ok.body, { cep: '01310100', street: 'Avenida Paulista', district: 'Bela Vista', city: 'São Paulo', uf: 'SP' });
  assert.equal((await request(app).get('/api/cep/99999998')).status, 404);
  assert.equal((await request(app).get('/api/cep/abc')).status, 400);
});
