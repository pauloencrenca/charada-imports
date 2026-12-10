import { assertPoolIsTestDatabase } from './helpers/require-test-env.js'; // sempre o primeiro import
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { db } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { escapeLike } from '../src/utils/sql.js';
import { hashPassword } from '../src/utils/password.js';
import { signParams } from '../src/domain/externalProxy/cloudinary.proxy.js';

await assertPoolIsTestDatabase(db);

// Painel administrativo contra o Postgres de testes (charada_test). Limpa só o que criou (ids + prefixo).
const app = createApp();
app.set('trust proxy', true); // permite simular IPs diferentes com X-Forwarded-For
const TAG = `zz-admin-${process.pid}-${Date.now()}`;
const EMAIL = `${TAG}@teste.local`;
const LOCKED_EMAIL = `${TAG}-lock@teste.local`;
const PASSWORD = 'senha-muito-segura-1';
const created = { admins: [], brands: [], categories: [], products: [] };
let cookie;

const agent = () => ({
  get: (url) => request(app).get(url).set('Cookie', cookie),
  post: (url, body) => request(app).post(url).set('Cookie', cookie).send(body),
  put: (url, body) => request(app).put(url).set('Cookie', cookie).send(body),
  patch: (url, body) => request(app).patch(url).set('Cookie', cookie).send(body),
  del: (url) => request(app).delete(url).set('Cookie', cookie),
});
const lastAudit = async (action, entityId) => {
  const [[row]] = await db.query(
    'SELECT * FROM audit_logs WHERE action = ? AND entity_id = ? AND admin_user_id = ANY(?) ORDER BY id DESC LIMIT 1',
    [action, String(entityId), created.admins]
  );
  return row;
};

before(async () => {
  for (const email of [EMAIL, LOCKED_EMAIL]) {
    const [[r]] = await db.query('INSERT INTO admin_users (email, password_hash) VALUES (?, ?) RETURNING id', [email, await hashPassword(PASSWORD)]);
    created.admins.push(r.id);
  }
});

after(async () => {
  try {
    const ids = created.products;
    if (ids.length) {
      await db.query('DELETE FROM product_variants WHERE product_id = ANY(?)', [ids]);
      await db.query('DELETE FROM product_images WHERE product_id = ANY(?)', [ids]);
      await db.query('DELETE FROM products WHERE id = ANY(?) AND slug LIKE ?', [ids, `${escapeLike(TAG)}%`]);
    }
    if (created.categories.length) await db.query('DELETE FROM categories WHERE id = ANY(?) AND slug LIKE ?', [created.categories, `${escapeLike(TAG)}%`]);
    if (created.brands.length) await db.query('DELETE FROM brands WHERE id = ANY(?) AND slug LIKE ?', [created.brands, `${escapeLike(TAG)}%`]);
    await db.query('DELETE FROM audit_logs WHERE admin_user_id = ANY(?)', [created.admins]);
    await db.query('DELETE FROM admin_users WHERE id = ANY(?) AND email LIKE ?', [created.admins, `${escapeLike(TAG)}%`]);
  } finally {
    await db.end();
  }
});

test('sem login o painel responde 401', async () => {
  const res = await request(app).get('/api/admin/products');
  assert.equal(res.status, 401);
});

test('5 senhas erradas bloqueiam só o IP que errou; o dono entra de outro IP', async () => {
  const loginFrom = (ip, password) =>
    request(app).post('/api/admin/auth/login').set('X-Forwarded-For', ip).send({ email: LOCKED_EMAIL, password });
  for (let i = 0; i < 5; i++) assert.equal((await loginFrom('203.0.113.9', 'errada')).status, 401);
  assert.ok(await lastAudit('admin.login_failed', created.admins[1]));
  assert.ok(await lastAudit('admin.locked', created.admins[1]));
  assert.equal((await loginFrom('203.0.113.9', PASSWORD)).status, 423); // IP do atacante: bloqueado mesmo com a senha certa
  assert.equal((await loginFrom('198.51.100.7', PASSWORD)).status, 200); // outro IP: entra normalmente
});

test('tentativas erradas simultâneas também bloqueiam o IP (contagem atômica)', async () => {
  const loginFrom = (password) =>
    request(app).post('/api/admin/auth/login').set('X-Forwarded-For', '203.0.113.50').send({ email: LOCKED_EMAIL, password });
  const statuses = (await Promise.all(Array.from({ length: 8 }, () => loginFrom('errada')))).map((r) => r.status);
  assert.ok(statuses.every((s) => s === 401 || s === 423), statuses.join(','));
  assert.equal((await loginFrom(PASSWORD)).status, 423);
});

test('e-mail inexistente responde igual a senha errada', async () => {
  const res = await request(app).post('/api/admin/auth/login').send({ email: `${TAG}-nao@teste.local`, password: 'x' });
  assert.equal(res.status, 401);
  assert.equal(res.body.code, 'invalid_credentials');
});

test('login certo cria cookie httpOnly e /me responde', async () => {
  const res = await request(app).post('/api/admin/auth/login').send({ email: EMAIL.toUpperCase(), password: PASSWORD });
  assert.equal(res.status, 200);
  const setCookie = res.headers['set-cookie'][0];
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /SameSite=Strict/);
  cookie = setCookie.split(';')[0];
  const me = await agent().get('/api/admin/auth/me');
  assert.equal(me.body.admin.email, EMAIL);
  assert.ok(await lastAudit('admin.login', created.admins[0]));
});

test('escrita sem JSON é recusada (proteção contra formulário de outro site)', async () => {
  const res = await request(app).post('/api/admin/cadastros/marcas').set('Cookie', cookie)
    .type('form').send('name=Outra');
  assert.equal(res.status, 415);
});

let productId;

test('cadastra marca, categoria e produto, com auditoria', async () => {
  const brand = await agent().post('/api/admin/cadastros/marcas', { name: `${TAG} Marca` });
  assert.equal(brand.status, 201);
  created.brands.push(brand.body.id);
  const cat = await agent().post('/api/admin/cadastros/categorias', { name: `${TAG} Cat` });
  created.categories.push(cat.body.id);
  const dup = await agent().post('/api/admin/cadastros/marcas', { name: `${TAG} Marca` });
  assert.equal(dup.status, 409);

  const res = await agent().post('/api/admin/products', {
    name: `${TAG} Tênis`, brandId: brand.body.id, categoryId: cat.body.id, priceCents: 29990, status: 'draft',
  });
  assert.equal(res.status, 201);
  productId = res.body.id;
  created.products.push(productId);
  assert.equal(res.body.slug, `${TAG}-tenis`);
  assert.ok(await lastAudit('product.create', productId));
});

test('alterar preço grava de/para no log', async () => {
  const current = (await agent().get(`/api/admin/products/${productId}`)).body;
  const res = await agent().put(`/api/admin/products/${productId}`, {
    name: current.name, brandId: current.brandId, categoryId: current.categoryId, priceCents: 24990, promoPriceCents: 19990, status: 'active',
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.priceCents, 24990);
  const log = await lastAudit('product.price_update', productId);
  assert.deepEqual(log.details.price_cents, { de: 29990, para: 24990 });
  assert.deepEqual(log.details.status, { de: 'draft', para: 'active' });
});

test('promoção maior que o preço é recusada', async () => {
  const res = await agent().put(`/api/admin/products/${productId}`, {
    name: 'x x', brandId: 1, categoryId: 1, priceCents: 1000, promoPriceCents: 2000,
  });
  assert.equal(res.status, 400);
});

test('tamanho e ajuste de estoque, sem ficar abaixo do reservado', async () => {
  const add = await agent().post(`/api/admin/products/${productId}/variants`, { size: 40.5, stockQty: 3 });
  assert.equal(add.status, 201);
  const dup = await agent().post(`/api/admin/products/${productId}/variants`, { size: 40.5, stockQty: 1 });
  assert.equal(dup.status, 409);
  const variant = add.body.variants[0];

  const res = await agent().patch(`/api/admin/variants/${variant.id}`, { stockQty: 7, reason: 'chegou mercadoria' });
  assert.equal(res.status, 200);
  assert.equal(res.body.variants[0].stockQty, 7);
  const log = await lastAudit('variant.stock_update', productId);
  assert.deepEqual(log.details.stock_qty, { de: 3, para: 7 });
  assert.equal(log.details.motivo, 'chegou mercadoria');

  await db.query('UPDATE product_variants SET reserved_qty = 2 WHERE id = ?', [variant.id]);
  const low = await agent().patch(`/api/admin/variants/${variant.id}`, { stockQty: 1 });
  assert.equal(low.status, 400);
});

test('fotos: assinatura, só aceita imagem da conta da loja, e exclusão registrada', async (t) => {
  const off = await agent().post('/api/admin/uploads/signature', {});
  assert.equal(off.status, 503); // sem chaves no .env.test

  Object.assign(env, { CLOUDINARY_CLOUD_NAME: 'loja', CLOUDINARY_API_KEY: 'k', CLOUDINARY_API_SECRET: 's' });
  t.after(() => Object.assign(env, { CLOUDINARY_CLOUD_NAME: undefined, CLOUDINARY_API_KEY: undefined, CLOUDINARY_API_SECRET: undefined }));
  const fetchCalls = [];
  t.mock.method(globalThis, 'fetch', async (url) => { fetchCalls.push(String(url)); return new Response('{}'); });

  const sig = await agent().post('/api/admin/uploads/signature', {});
  assert.equal(sig.status, 200);
  assert.equal(sig.body.allowed_formats, 'jpg,jpeg,png,webp,avif');
  assert.equal(sig.body.signature, signParams({ allowed_formats: sig.body.allowed_formats, folder: env.CLOUDINARY_FOLDER, timestamp: sig.body.timestamp }, 's'));

  const publicId = `${env.CLOUDINARY_FOLDER}/${TAG}`;
  const foreign = await agent().post(`/api/admin/products/${productId}/images`, {
    publicId, url: 'https://res.cloudinary.com/outra-conta/image/upload/x.jpg', altText: 'Tênis',
  });
  assert.equal(foreign.status, 400);

  const ok = await agent().post(`/api/admin/products/${productId}/images`, {
    publicId, url: `https://res.cloudinary.com/loja/image/upload/v1/${publicId}.jpg`, altText: 'Tênis de lado',
  });
  assert.equal(ok.status, 201);
  const imageId = ok.body.images[0].id;
  assert.ok(await lastAudit('image.create', productId));

  const del = await agent().del(`/api/admin/images/${imageId}`);
  assert.equal(del.status, 200);
  assert.equal(del.body.images.length, 0);
  assert.ok(await lastAudit('image.delete', productId));
  assert.ok(fetchCalls[0].includes('/v1_1/loja/image/destroy'));
});

test('log de auditoria pode ser consultado pelo painel', async () => {
  const res = await agent().get(`/api/admin/audit-logs?entity=product&entityId=${productId}`);
  assert.equal(res.status, 200);
  assert.ok(res.body.items.some((i) => i.action === 'product.price_update' && i.adminEmail === EMAIL));
});

test('logout encerra a sessão na hora', async () => {
  const res = await agent().post('/api/admin/auth/logout', {});
  assert.equal(res.status, 204);
  const me = await agent().get('/api/admin/auth/me');
  assert.equal(me.status, 401);
});
