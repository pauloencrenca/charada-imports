import { assertPoolIsTestDatabase } from './helpers/require-test-env.js'; // sempre o primeiro import
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { db } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { escapeLike } from '../src/utils/sql.js';
import { hashPassword } from '../src/utils/password.js';

await assertPoolIsTestDatabase(db);

// Login único da loja: cliente cria conta e entra; admin entra pela mesma rota e recebe o cookie do painel.
const app = createApp();
const TAG = `zz-conta-${process.pid}-${Date.now()}`;
const CLIENTE = `${TAG}@teste.local`;
const ADMIN = `${TAG}-adm@teste.local`;
const SENHA = 'senha-muito-segura-1';
const cookieOf = (res) => (res.headers['set-cookie'] ?? []).map((c) => c.split(';')[0]).join('; ');

after(async () => {
  try {
    await db.query('DELETE FROM customer_accounts WHERE email LIKE ?', [`${escapeLike(TAG)}%`]);
    await db.query('DELETE FROM audit_logs WHERE admin_user_id IN (SELECT id FROM admin_users WHERE email = ?)', [ADMIN]);
    await db.query('DELETE FROM admin_users WHERE email = ?', [ADMIN]);
  } finally {
    await db.end();
  }
});

test('visitante sem login: /me devolve tudo null', async () => {
  const res = await request(app).get('/api/conta/me');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { cliente: null, admin: null });
});

test('cadastro: senha curta é recusada', async () => {
  const res = await request(app).post('/api/conta/cadastro').send({ name: 'Ana', email: CLIENTE, password: 'curta' });
  assert.equal(res.status, 400);
});

test('cliente cria conta, fica logado, sai e entra de novo', async () => {
  const cad = await request(app).post('/api/conta/cadastro').send({ name: 'Ana Souza', email: CLIENTE.toUpperCase(), password: SENHA });
  assert.equal(cad.status, 201);
  assert.equal(cad.body.cliente.email, CLIENTE);
  let cookie = cookieOf(cad);
  assert.match(cookie, /charada_cliente=/);

  const me = await request(app).get('/api/conta/me').set('Cookie', cookie);
  assert.equal(me.body.cliente.name, 'Ana Souza');
  assert.equal(me.body.admin, null);

  const dup = await request(app).post('/api/conta/cadastro').send({ name: 'Outra', email: CLIENTE, password: SENHA });
  assert.equal(dup.status, 409);

  assert.equal((await request(app).post('/api/conta/logout').set('Cookie', cookie).send({})).status, 204);
  assert.equal((await request(app).get('/api/conta/me').set('Cookie', cookie)).body.cliente, null); // sessão apagada no banco

  assert.equal((await request(app).post('/api/conta/login').send({ email: CLIENTE, password: 'errada-errada' })).status, 401);
  const login = await request(app).post('/api/conta/login').send({ email: CLIENTE, password: SENHA });
  assert.equal(login.status, 200);
  assert.equal(login.body.tipo, 'cliente');
  cookie = cookieOf(login);
  // cliente não abre o painel
  assert.equal((await request(app).get('/api/admin/products').set('Cookie', cookie)).status, 401);
});

test('admin entra pela tela da loja, abre o painel e continua vendo a loja', async () => {
  await db.query('INSERT INTO admin_users (email, password_hash) VALUES (?, ?)', [ADMIN, await hashPassword(SENHA)]);
  const cad = await request(app).post('/api/conta/cadastro').send({ name: 'Admin', email: ADMIN, password: SENHA });
  // e-mail de admin não vira conta de cliente, mas responde como um e-mail livre (não revela o admin)
  assert.equal(cad.status, 201);
  assert.equal(cookieOf(cad), '');
  const [[conta]] = await db.query('SELECT COUNT(*) AS n FROM customer_accounts WHERE email = ?', [ADMIN]);
  assert.equal(conta.n, 0);

  const login = await request(app).post('/api/conta/login').send({ email: ADMIN, password: SENHA });
  assert.equal(login.status, 200);
  assert.equal(login.body.tipo, 'admin');
  const cookie = cookieOf(login);
  assert.match(cookie, /charada_admin=/);

  assert.equal((await request(app).get('/api/admin/products').set('Cookie', cookie)).status, 200);
  assert.equal((await request(app).get('/api/catalog/products').set('Cookie', cookie)).status, 200);
  assert.equal((await request(app).get('/api/conta/me').set('Cookie', cookie)).body.admin.email, ADMIN);

  await request(app).post('/api/conta/logout').set('Cookie', cookie).send({});
  assert.equal((await request(app).get('/api/admin/products').set('Cookie', cookie)).status, 401);
});
