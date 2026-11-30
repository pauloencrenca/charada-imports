import test from 'node:test';
import assert from 'node:assert/strict';
import { createLifecycle } from '../src/lifecycle.js';

const quietLogger = { info() {}, error() {} };

function build({ closeError, endError } = {}) {
  const calls = [];
  const exits = [];
  const server = {
    close(cb) { calls.push('server.close'); cb(closeError); },
    closeIdleConnections() {},
  };
  const db = { async end() { calls.push('db.end'); if (endError) throw endError; } };
  const lifecycle = createLifecycle({ server, db, logger: quietLogger, exit: (c) => exits.push(c) });
  return { calls, exits, lifecycle };
}

test('fecha o servidor, depois libera o banco, e sai com 0', async () => {
  const { calls, exits, lifecycle } = build();
  await lifecycle.shutdown('SIGTERM');
  assert.deepEqual(calls, ['server.close', 'db.end']);
  assert.deepEqual(exits, [0]);
});

test('mantém o código de saída pedido (1 em erro de inicialização)', async () => {
  const { exits, lifecycle } = build();
  await lifecycle.shutdown('startup-error', 1);
  assert.deepEqual(exits, [1]);
});

test('falha ao liberar o banco resulta em saída 1', async () => {
  const { exits, lifecycle } = build({ endError: new Error('falhou') });
  await lifecycle.shutdown('SIGTERM');
  assert.deepEqual(exits, [1]);
});

test('chamadas repetidas encerram uma única vez', async () => {
  const { calls, exits, lifecycle } = build();
  await Promise.all([lifecycle.shutdown('SIGINT'), lifecycle.shutdown('SIGINT')]);
  assert.equal(calls.filter((c) => c === 'db.end').length, 1);
  assert.equal(exits.length, 1);
});

test('servidor que nunca abriu (close com erro) ainda libera o banco', async () => {
  const { calls, exits, lifecycle } = build({ closeError: new Error('not running') });
  await lifecycle.shutdown('startup-error', 1);
  assert.ok(calls.includes('db.end'));
  assert.deepEqual(exits, [1]);
});
