import test from 'node:test';
import assert from 'node:assert/strict';
import { assertSeedTarget, assertConnectedDatabase, openGuardedSeedConnection } from '../src/config/guards.js';

const okEnv = { APP_ENV: 'development', DB_NAME: 'charada_dev', DB_HOST: '127.0.0.1', DB_PORT: 5432, DB_USER: 'u', DB_PASSWORD: 'p' };
const okArgv = ['--expect=development', '--confirm=charada_dev'];

// ---------- camada 1: variáveis e argumentos ----------
test('aceita desenvolvimento, banco _dev, banco local e confirmação correta', () => {
  assert.doesNotThrow(() => assertSeedTarget({ env: okEnv, argv: okArgv }));
});

test('recusa teste e produção', () => {
  assert.throws(() => assertSeedTarget({ env: { ...okEnv, APP_ENV: 'test' }, argv: okArgv }), /APP_ENV/);
  assert.throws(() => assertSeedTarget({ env: { ...okEnv, APP_ENV: 'production' }, argv: okArgv }), /APP_ENV/);
});

test('recusa o banco nexus e bancos do sistema', () => {
  for (const name of ['nexus', 'postgres', 'template1']) {
    assert.throws(() => assertSeedTarget({ env: { ...okEnv, DB_NAME: name }, argv: ['--expect=development', `--confirm=${name}`] }), /protegido/);
  }
});

test('recusa banco que não termina em _dev', () => {
  assert.throws(() => assertSeedTarget({ env: { ...okEnv, DB_NAME: 'charada_prod' }, argv: ['--expect=development', '--confirm=charada_prod'] }), /_dev/);
});

test('recusa banco remoto', () => {
  assert.throws(() => assertSeedTarget({ env: { ...okEnv, DB_HOST: 'db.exemplo.com' }, argv: okArgv }), /local/);
});

test('exige --expect e --confirm com o nome do banco', () => {
  assert.throws(() => assertSeedTarget({ env: okEnv, argv: ['--confirm=charada_dev'] }), /--expect/);
  assert.throws(() => assertSeedTarget({ env: okEnv, argv: ['--expect=development'] }), /--confirm/);
  assert.throws(() => assertSeedTarget({ env: okEnv, argv: ['--expect=development', '--confirm=outro_dev'] }), /--confirm/);
});

test('lista todos os problemas de uma vez', () => {
  assert.throws(() => assertSeedTarget({ env: { APP_ENV: 'production', DB_NAME: 'nexus', DB_HOST: 'x' }, argv: [] }), (e) => e.message.split('\n').length > 4);
});

// ---------- camada 2: banco realmente conectado (SELECT current_database()) ----------
const fakeConn = (name) => {
  const state = { ended: false, queries: [] };
  return {
    state,
    query: async (sql) => { state.queries.push(sql); return [[{ name }]]; },
    end: async () => { state.ended = true; },
  };
};

test('conexão em charada_dev é aceita', async () => {
  assert.equal(await assertConnectedDatabase(fakeConn('charada_dev'), okEnv), 'charada_dev');
});

test('recusa quando o servidor responde outro banco, mesmo com DB_NAME correto', async () => {
  await assert.rejects(assertConnectedDatabase(fakeConn('nexus'), okEnv), /nexus|protegido|DB_NAME/);
  await assert.rejects(assertConnectedDatabase(fakeConn('charada_test'), okEnv), /DB_NAME|_dev/);
});

test('recusa conexão sem banco selecionado (current_database() nulo)', async () => {
  await assert.rejects(assertConnectedDatabase(fakeConn(null), okEnv), /nenhum banco/);
});

test('openGuardedSeedConnection devolve a conexão só depois das duas camadas', async () => {
  const conn = fakeConn('charada_dev');
  const got = await openGuardedSeedConnection({ env: okEnv, argv: okArgv, connect: async () => conn });
  assert.equal(got, conn);
  assert.deepEqual(conn.state.queries, ['SELECT current_database() AS name']); // a única consulta feita foi a de identidade
  assert.equal(conn.state.ended, false);
});

test('falha na camada 1: nem chega a conectar', async () => {
  let connected = false;
  await assert.rejects(
    openGuardedSeedConnection({ env: { ...okEnv, APP_ENV: 'test' }, argv: okArgv, connect: async () => { connected = true; return fakeConn('charada_dev'); } }),
    /APP_ENV/
  );
  assert.equal(connected, false);
});

test('falha na camada 2: fecha a conexão e recusa, sem executar nenhuma escrita', async () => {
  const conn = fakeConn('nexus');
  await assert.rejects(openGuardedSeedConnection({ env: okEnv, argv: okArgv, connect: async () => conn }));
  assert.equal(conn.state.ended, true);
  assert.deepEqual(conn.state.queries, ['SELECT current_database() AS name']);
});
