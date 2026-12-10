// Cópia de segurança (SOMENTE LEITURA) do banco conectado: um arquivo .sql com os INSERTs de todas as tabelas.
// Usado por `npm run backup` e pelo migrate antes de alterar o banco.
// Restaurar: rode as migrações num banco vazio e depois o arquivo (psql ou o SQL Editor do Supabase; veja o README).
import { escapeIdentifier as id, escapeLiteral } from 'pg';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { connectDb } from './db.js';

export const BACKUP_DIR = fileURLToPath(new URL('../../../backups/', import.meta.url));

// Ordem de restauração: quem é referenciado (FK) vem antes de quem referencia.
export function sortByDependencies(tables, deps) {
  const done = new Set();
  const order = [];
  const visit = (t, path = new Set()) => {
    if (done.has(t) || path.has(t)) return; // path: ciclo de FK (não existe hoje) não trava a ordenação
    path.add(t);
    for (const d of deps.filter((x) => x.child === t && x.parent !== t)) visit(d.parent, path);
    done.add(t);
    order.push(t);
  };
  for (const t of [...tables].sort()) visit(t);
  return order;
}

// Gera o SQL de uma conexão já aberta. Colunas geradas (ex.: available_qty) ficam de fora: o Postgres as recalcula.
// Todo valor sai como texto do próprio Postgres (::text): datas, JSON e números voltam idênticos ao restaurar.
export async function dumpDatabase(conn) {
  await conn.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY'); // todas as tabelas no mesmo instante
  try {
    await conn.query("SET LOCAL TIME ZONE 'UTC'");
    const [[{ name }]] = await conn.query('SELECT current_database() AS name');
    const [tables] = await conn.query(
      `SELECT c.relname AS t FROM pg_class c
       WHERE c.relnamespace = current_schema()::regnamespace AND c.relkind = 'r' AND c.relname <> 'schema_migrations'`,
    );
    const [deps] = await conn.query(
      `SELECT ch.relname AS child, pa.relname AS parent FROM pg_constraint k
       JOIN pg_class ch ON ch.oid = k.conrelid JOIN pg_class pa ON pa.oid = k.confrelid
       WHERE k.contype = 'f' AND k.connamespace = current_schema()::regnamespace`,
    );
    const counts = {};
    const lines = [
      `-- Backup de dados do banco ${name} em ${new Date().toISOString()} (sem CREATE TABLE: aplique as migrações antes).`,
      "SET client_encoding = 'UTF8';", "SET TIME ZONE 'UTC';", 'BEGIN;', '',
    ];
    const identities = [];
    for (const t of sortByDependencies(tables.map((r) => r.t), deps)) {
      const [cols] = await conn.query(
        `SELECT a.attname AS c, a.attidentity <> '' AS ident FROM pg_attribute a
         WHERE a.attrelid = ?::regclass AND a.attnum > 0 AND NOT a.attisdropped AND a.attgenerated = ''
         ORDER BY a.attnum`,
        [id(t)],
      );
      const names = cols.map((c) => c.c);
      identities.push(...cols.filter((c) => c.ident).map((c) => [t, c.c]));
      const [rows] = await conn.query(`SELECT ${names.map((n) => `${id(n)}::text AS ${id(n)}`).join(', ')} FROM ${id(t)}`);
      counts[t] = rows.length;
      const head = `INSERT INTO ${id(t)} (${names.map(id).join(', ')})${cols.some((c) => c.ident) ? ' OVERRIDING SYSTEM VALUE' : ''} VALUES`;
      lines.push(`-- ${t}: ${rows.length} registro(s)`);
      for (const row of rows) lines.push(`${head} (${names.map((n) => (row[n] === null ? 'NULL' : escapeLiteral(row[n]))).join(', ')});`);
      lines.push('');
    }
    // Ids gerados (IDENTITY) continuam depois do maior id restaurado.
    for (const [t, c] of identities) {
      lines.push(`SELECT setval(pg_get_serial_sequence(${escapeLiteral(id(t))}, ${escapeLiteral(c)}), COALESCE(MAX(${id(c)}), 0) + 1, false) FROM ${id(t)};`);
    }
    lines.push('COMMIT;', '');
    return { name, counts, sql: lines.join('\n') };
  } finally {
    await conn.query('ROLLBACK');
  }
}

// Abre uma conexão própria, grava backups/<banco>-<data>-<motivo>.sql e devolve { file, counts }. Qualquer falha lança erro.
export async function backupDatabase(config, { reason = 'manual', dir = BACKUP_DIR } = {}) {
  const conn = await connectDb(config);
  try {
    const { name, counts, sql } = await dumpDatabase(conn);
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    await mkdir(dir, { recursive: true });
    const file = join(dir, `${name}-${stamp}-${reason}.sql`);
    await writeFile(file, sql, { flag: 'wx' }); // wx: nunca sobrescreve um backup existente
    return { file, counts };
  } finally {
    await conn.end().catch(() => {});
  }
}
