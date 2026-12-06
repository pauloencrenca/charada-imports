// Não toca no banco (só middlewares com app próprio): por isso não importa o require-test-env.
import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import { z } from 'zod';
import { validate } from '../src/middlewares/validate.js';
import { errorHandler } from '../src/middlewares/errorHandler.js';
import { AppError } from '../src/utils/AppError.js';
import { listQuerySchema } from '../src/controller/schemas/catalog.schemas.js';

const app = express();
app.use(express.json());
app.get('/lista', validate({ query: listQuerySchema }), (req, res) => res.json(req.validated.query));
app.post('/itens', validate({ body: z.object({ nome: z.string().min(2) }) }), (req, res) => res.status(201).json(req.validated.body));
app.get('/nao-achou', (req, res, next) => next(AppError.notFound('Produto não encontrado')));
app.get('/explode', () => { throw new Error('segredo interno do servidor'); });
app.use(errorHandler);

test('validate aplica padrões e ignora parâmetro vazio', async () => {
  const res = await request(app).get('/lista?q=&tamanho=40,5');
  assert.equal(res.status, 200);
  assert.equal(res.body.page, 1);
  assert.equal(res.body.size, 40.5);
  assert.equal(res.body.search, undefined);
});

test('validate devolve 400 com os campos inválidos', async () => {
  const res = await request(app).get('/lista?limit=100&ordem=xyz');
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'bad_request');
  const fields = res.body.details.map((d) => d.field);
  assert.ok(fields.includes('limit'));
  assert.ok(fields.includes('ordem'));
});

test('validate também protege o body', async () => {
  assert.equal((await request(app).post('/itens').send({ nome: 'a' })).status, 400);
  assert.equal((await request(app).post('/itens').send({ nome: 'ok' })).status, 201);
});

test('AppError vira resposta controlada', async () => {
  const res = await request(app).get('/nao-achou');
  assert.equal(res.status, 404);
  assert.equal(res.body.error, 'Produto não encontrado');
});

test('erro inesperado vira 500 sem vazar detalhes', async () => {
  const res = await request(app).get('/explode');
  assert.equal(res.status, 500);
  assert.equal(res.body.error, 'Erro interno');
  assert.ok(!JSON.stringify(res.body).includes('segredo interno'));
});
