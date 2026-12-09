// Cópia de segurança (SOMENTE LEITURA) do banco conectado: um arquivo .sql com os INSERTs de todas as tabelas,
// no mesmo formato de um mysqldump "só dados". Usado por `npm run backup` e pelo migrate antes de alterar o banco.
// Restaurar: rode as migrações num banco vazio e depois `mysql -u ... <banco> < arquivo.sql` (veja o README).
import mysql from 'mysql2/promise';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

export const BACKUP_DIR = fileURLToPath(new URL('../../../backups/', import.meta.url));

// JSON vira texto; o resto (texto, número em string, Buffer, null) o mysql2 escapa sozinho.
const toSqlValue = (v) => (v !== null && typeof v === 'object' && !Buffer.isBuffer(v) ? JSON.stringify(v) : v);

// Gera o SQL de uma conexão já aberta. Colunas geradas (ex.: available_qty) ficam de fora: o MySQL as recalcula.
export async function dumpDatabase(conn) {
  await conn.query("SET time_zone = '+00:00'"); // TIMESTAMP lido em UTC, igual ao SET do arquivo gerado
  await conn.query('START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY'); // todas as tabelas no mesmo instante
  try {
    const [[{ name }]] = await conn.query('SELECT DATABASE() AS name');
    const [tables] = await conn.query(
      "SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE' ORDER BY table_name",
    );
    const counts = {};
    const lines = [
      `-- Backup de dados do banco ${name} em ${new Date().toISOString()} (sem CREATE TABLE: aplique as migrações antes).`,
      'SET NAMES utf8mb4;', "SET time_zone = '+00:00';", 'SET FOREIGN_KEY_CHECKS = 0;', '',
    ];
    for (const { t } of tables) {
      const [cols] = await conn.query(
        "SELECT column_name AS c FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ? AND COALESCE(generation_expression, '') = '' ORDER BY ordinal_position",
        [t],
      );
      const names = cols.map((c) => c.c);
      const [rows] = await conn.query(`SELECT ${names.map((n) => mysql.escapeId(n)).join(', ')} FROM ${mysql.escapeId(t)}`);
      counts[t] = rows.length;
      lines.push(`-- ${t}: ${rows.length} registro(s)`);
      for (const row of rows) {
        lines.push(mysql.format('INSERT INTO ?? (??) VALUES (?);', [t, names, names.map((n) => toSqlValue(row[n]))]));
      }
      lines.push('');
    }
    lines.push('SET FOREIGN_KEY_CHECKS = 1;', '');
    return { name, counts, sql: lines.join('\n') };
  } finally {
    await conn.query('ROLLBACK');
  }
}

// Abre uma conexão própria (datas e números grandes chegam como texto, sem conversão de fuso nem perda),
// grava backups/<banco>-<data>-<motivo>.sql e devolve { file, counts }. Qualquer falha lança erro.
export async function backupDatabase(options, { reason = 'manual', dir = BACKUP_DIR } = {}) {
  const conn = await mysql.createConnection({ ...options, dateStrings: true, supportBigNumbers: true, bigNumberStrings: true });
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
