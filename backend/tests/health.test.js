import './helpers/require-test-env.js'; // sempre o primeiro import
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { db } from '../src/config/db.js';

const app = createApp();
after(() => db.end());

test('GET /api/health responde 200', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'ok');
});

test('GET /api/health/ready: 200 só com todas as migrações aplicadas', async () => {
  const res = await request(app).get('/api/health/ready');
  assert.equal(res.status, 200);
  assert.equal(res.body.database, 'ok');
  assert.ok(res.body.migrations.required >= 1);
  assert.equal(res.body.migrations.applied, res.body.migrations.required);
  assert.equal(res.body.migrations.pending, 0);
});

test('rota inexistente devolve 404 em JSON', async () => {
  const res = await request(app).get('/api/nao-existe');
  assert.equal(res.status, 404);
  assert.equal(res.body.error, 'Rota não encontrada');
});

test('JSON inválido devolve 400', async () => {
  const res = await request(app).post('/api/qualquer').set('Content-Type', 'application/json').send('{quebrado');
  assert.equal(res.status, 400);
});

test('resposta tem X-Request-Id e não revela o Express', async () => {
  const res = await request(app).get('/api/health');
  assert.ok(res.headers['x-request-id']);
  assert.equal(res.headers['x-powered-by'], undefined);
});
