import { assertPoolIsTestDatabase } from './helpers/require-test-env.js'; // sempre o primeiro import
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { db } from '../src/config/db.js';
import { withTransaction } from '../src/utils/transaction.js';

// Confere o banco do pool ANTES de qualquer escrita. Se falhar, o arquivo não executa nenhum teste.
await assertPoolIsTestDatabase(db);

const PROBE_KEY = `tx_probe_${process.pid}_${Date.now()}`;

after(async () => {
  try {
    // Rede de segurança: remove apenas a chave exata criada por este teste (normalmente já não existe).
    await db.query('DELETE FROM store_settings WHERE setting_key = ?', [PROBE_KEY]);
  } finally {
    await db.end(); // o pool sempre é encerrado
  }
});

test('rollback real: nada do que foi gravado na transação sobrevive ao erro', async () => {
  await assert.rejects(
    withTransaction(db, async (conn) => {
      await conn.query('INSERT INTO store_settings (setting_key, setting_value) VALUES (?, ?)', [PROBE_KEY, 'x']);
      const [[inside]] = await conn.query('SELECT COUNT(*) AS n FROM store_settings WHERE setting_key = ?', [PROBE_KEY]);
      assert.equal(inside.n, 1); // dentro da transação o registro existe...
      throw new Error('falha proposital');
    }),
    /falha proposital/
  );
  const [[outside]] = await db.query('SELECT COUNT(*) AS n FROM store_settings WHERE setting_key = ?', [PROBE_KEY]);
  assert.equal(outside.n, 0); // ...e depois do erro ele não existe mais
});
