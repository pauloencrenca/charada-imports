import test from 'node:test';
import assert from 'node:assert/strict';
import { withTransaction } from '../src/utils/transaction.js';

function fakePool({ rollbackFails = false } = {}) {
  const log = [];
  const conn = {
    beginTransaction: async () => log.push('begin'),
    commit: async () => log.push('commit'),
    rollback: async () => { log.push('rollback'); if (rollbackFails) throw new Error('conexão perdida'); },
    release: () => log.push('release'),
  };
  return { log, pool: { getConnection: async () => conn } };
}

test('sucesso: begin, commit e libera a conexão', async () => {
  const { log, pool } = fakePool();
  assert.equal(await withTransaction(pool, async () => 'ok'), 'ok');
  assert.deepEqual(log, ['begin', 'commit', 'release']);
});

test('erro: rollback, libera a conexão e repassa o erro original', async () => {
  const { log, pool } = fakePool();
  await assert.rejects(withTransaction(pool, async () => { throw new Error('falhou'); }), /falhou/);
  assert.deepEqual(log, ['begin', 'rollback', 'release']);
});

test('deadlock é repetido e depois dá certo', async () => {
  const { log, pool } = fakePool();
  let calls = 0;
  const result = await withTransaction(pool, async () => {
    if (++calls === 1) throw Object.assign(new Error('deadlock'), { code: '40P01' });
    return 'ok';
  });
  assert.equal(result, 'ok');
  assert.deepEqual(log, ['begin', 'rollback', 'release', 'begin', 'commit', 'release']);
});

test('deadlock persistente desiste após as tentativas', async () => {
  const { pool } = fakePool();
  let calls = 0;
  await assert.rejects(withTransaction(pool, async () => { calls++; throw Object.assign(new Error('d'), { code: '40P01' }); }, { retries: 2 }));
  assert.equal(calls, 3);
});

test('erro comum não é repetido', async () => {
  const { pool } = fakePool();
  let calls = 0;
  await assert.rejects(withTransaction(pool, async () => { calls++; throw new Error('x'); }));
  assert.equal(calls, 1);
});

test('falha no rollback não esconde o erro original', async () => {
  const { pool } = fakePool({ rollbackFails: true });
  await assert.rejects(withTransaction(pool, async () => { throw new Error('erro original'); }), /erro original/);
});
