import { assertPoolIsTestDatabase } from './helpers/require-test-env.js'; // sempre o primeiro import
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { db } from '../src/config/db.js';
import { validacaoCpfCnpj } from '../src/domain/documento.domain.js';

await assertPoolIsTestDatabase(db);

// Instala as functions como o npm run db:procedures faz (CREATE OR REPLACE: rodar de novo não muda nada).
before(async () => {
  const dir = fileURLToPath(new URL('../../database/procedures/', import.meta.url));
  for (const name of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) await db.query(await readFile(dir + name, 'utf8'));
});
after(() => db.end());

test('fn_validacao_cpf_cnpj segue a mesma regra da API', async () => {
  const docs = ['529.982.247-25', '52998224726', '111.111.111-11', '12.ABC.345/01DE-35', '12ABC34501DE36', '1234', ''];
  for (const doc of docs) {
    const [[{ tipo }]] = await db.query('SELECT fn_validacao_cpf_cnpj(?) AS tipo', [doc]);
    assert.equal(tipo, validacaoCpfCnpj(doc), doc);
  }
});

test('sp_pedido_consultar: pedido inexistente devolve NULL; sp_admin_sessoes_limpar devolve um número', async () => {
  const [[{ r }]] = await db.query('SELECT sp_pedido_consultar(?) AS r', ['CH-NAOEXISTE']);
  assert.equal(r, null);
  const [[{ n }]] = await db.query('SELECT sp_admin_sessoes_limpar() AS n');
  assert.equal(typeof n, 'number');
});
