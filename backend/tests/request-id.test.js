// Não toca no banco: o pool do db.js só conecta na primeira consulta, e estas rotas não consultam.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { db } from '../src/config/db.js';

const app = createApp();
after(() => db.end());

test('JSON inválido: 400 com o mesmo request ID no cabeçalho e no corpo', async () => {
  const res = await request(app).post('/api/qualquer').set('Content-Type', 'application/json').send('{"nome": ');
  assert.equal(res.status, 400);
  assert.equal(res.body.error, 'JSON inválido');
  assert.match(res.headers['x-request-id'], /^[0-9a-f-]{36}$/);
  assert.equal(res.body.requestId, res.headers['x-request-id']);
});

test('corpo grande demais: 413 também mantém o request ID', async () => {
  const res = await request(app).post('/api/qualquer').set('Content-Type', 'application/json')
    .send(JSON.stringify({ x: 'a'.repeat(110_000) }));
  assert.equal(res.status, 413);
  assert.match(res.headers['x-request-id'], /^[0-9a-f-]{36}$/);
  assert.equal(res.body.requestId, res.headers['x-request-id']);
});

test('charset ou encoding não suportado: 415 (erro do cliente), não 500, com request ID', async () => {
  const charset = await request(app).post('/api/qualquer').set('Content-Type', 'application/json; charset=xyz').send('{}');
  const encoding = await request(app).post('/api/qualquer').set('Content-Type', 'application/json').set('Content-Encoding', 'xyz').send('{}');
  for (const res of [charset, encoding]) {
    assert.equal(res.status, 415);
    assert.equal(res.body.error, 'Requisição inválida');
    assert.match(res.headers['x-request-id'], /^[0-9a-f-]{36}$/);
    assert.equal(res.body.requestId, res.headers['x-request-id']);
  }
});

test('cada requisição recebe um ID diferente', async () => {
  const [a, b] = await Promise.all([request(app).get('/api/health'), request(app).get('/api/health')]);
  assert.ok(a.headers['x-request-id']);
  assert.notEqual(a.headers['x-request-id'], b.headers['x-request-id']);
});
