// Travas de produção do env.js: HTTPS e IP real do cliente (TRUST_PROXY). Roda o env.js num processo à parte,
// só com variáveis em memória (nenhum banco é acessado).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const prod = {
  APP_ENV: 'production', DB_HOST: 'db.exemplo.com', DB_USER: 'u', DB_PASSWORD: 'p', DB_NAME: 'charada',
  SITE_URL: 'https://loja.exemplo.com', PUBLIC_API_URL: 'https://api.exemplo.com', TRUST_PROXY: '1',
  MP_ACCESS_TOKEN: 'x', MP_PUBLIC_KEY: 'x', MP_WEBHOOK_SECRET: 'x', MELHOR_ENVIO_TOKEN: 'x',
  MELHOR_ENVIO_USER_AGENT: 'Loja (a@b.c)', MELHOR_ENVIO_SANDBOX: 'false',
};
const run = (vars) => spawnSync(process.execPath, ['-e', "await import('./src/config/env.js')"], {
  env: { PATH: process.env.PATH, ...vars }, encoding: 'utf8',
});

test('produção completa e em https inicia', () => {
  assert.equal(run(prod).status, 0);
});

test('produção recusa SITE_URL ou PUBLIC_API_URL sem https', () => {
  const r = run({ ...prod, SITE_URL: 'http://loja.exemplo.com' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /SITE_URL/);
  assert.equal(run({ ...prod, PUBLIC_API_URL: 'http://api.exemplo.com' }).status, 1);
});

test('produção recusa TRUST_PROXY=0 (todos os clientes teriam o mesmo IP)', () => {
  const r = run({ ...prod, TRUST_PROXY: '0' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /TRUST_PROXY/);
});
