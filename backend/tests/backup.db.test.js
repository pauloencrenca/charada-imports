import { assertPoolIsTestDatabase } from './helpers/require-test-env.js'; // sempre o primeiro import
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { db, connectDb } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { dumpDatabase, sortByDependencies } from '../src/config/backup.js';

await assertPoolIsTestDatabase(db);
after(() => db.end());

const TAG = `zz-backup-${process.pid}-${Date.now()}`;
const config = { host: env.DB_HOST, port: env.DB_PORT, user: env.DB_USER, password: env.DB_PASSWORD, database: env.DB_NAME };

test('sortByDependencies: tabela referenciada vem antes de quem a referencia', () => {
  const deps = [{ child: 'products', parent: 'brands' }, { child: 'product_variants', parent: 'products' }];
  assert.deepEqual(sortByDependencies(['product_variants', 'products', 'brands'], deps), ['brands', 'products', 'product_variants']);
});

// Restaura o próprio backup por cima do banco vazio, dentro de uma transação desfeita no final:
// prova que o arquivo roda no Postgres (ordem de FKs, ids IDENTITY, colunas geradas, aspas) e devolve os mesmos dados.
test('backup restaura os mesmos registros, inclusive texto com aspas e ids', async () => {
  const conn = await connectDb(config);
  try {
    await conn.query('INSERT INTO brands (name, slug) VALUES (?, ?)', [`${TAG} d'Água "x"`, `${TAG}-marca`]);
    const { counts, sql } = await dumpDatabase(conn);
    assert.ok(counts.brands >= 1);
    assert.match(sql, /OVERRIDING SYSTEM VALUE/);
    assert.doesNotMatch(sql, /available_qty/); // coluna gerada fica de fora

    const [before] = await conn.query('SELECT id, name, slug, created_at FROM brands ORDER BY id');
    await conn.query('BEGIN');
    try {
      const [tables] = await conn.query("SELECT string_agg(format('%I', relname), ', ') AS t FROM pg_class WHERE relnamespace = current_schema()::regnamespace AND relkind = 'r' AND relname <> 'schema_migrations'");
      await conn.query(`TRUNCATE ${tables[0].t}`);
      await conn.query(sql.replace(/^BEGIN;$|^COMMIT;$/gm, '')); // já estamos numa transação
      const [after] = await conn.query('SELECT id, name, slug, created_at FROM brands ORDER BY id');
      assert.deepEqual(after, before);
      const [[{ id }]] = await conn.query('INSERT INTO brands (name, slug) VALUES (?, ?) RETURNING id', [`${TAG}2`, `${TAG}-2`]);
      assert.ok(id > Math.max(...before.map((b) => b.id))); // o contador de ids continua depois do maior restaurado
    } finally {
      await conn.query('ROLLBACK');
    }
  } finally {
    await conn.query('DELETE FROM brands WHERE slug LIKE ?', [`${TAG}%`]);
    await conn.end();
  }
});
