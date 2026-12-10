// Fonte única da verdade sobre as migrações: lê os arquivos de database/ddl
// e compara com o que o banco registrou. Usado pelo script de migração e pelo /ready.
import { readdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

export const MIGRATIONS_DIR = fileURLToPath(new URL('../../../database/ddl/', import.meta.url));

// Retorna [{ name, sql, checksum }] em ordem alfabética (001_, 002_...).
// CRLF (Windows) vira LF antes do checksum, para o resultado ser igual em qualquer computador.
export async function loadMigrationFiles(dir = MIGRATIONS_DIR) {
  const names = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  const files = [];
  for (const name of names) {
    const sql = (await readFile(join(dir, name), 'utf8')).replace(/\r\n/g, '\n');
    files.push({ name, sql, checksum: createHash('sha256').update(sql).digest('hex') });
  }
  return files;
}

// Comandos que apagam ou reescrevem dados. "ON DELETE/ON UPDATE" (regras de FK) e gatilhos "BEFORE/AFTER ... OR UPDATE" não contam.
// Comentários e textos entre aspas são ignorados para não acusar a palavra "DELETE" numa explicação.
const DESTRUCTIVE = /(?<!\b(?:ON|BEFORE|AFTER|OR)\s+)\b(DROP|TRUNCATE|DELETE|UPDATE|RENAME|REPLACE)\b/gi;
export function destructiveCommands(sql) {
  const code = sql
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/--[^\n]*/g, ' ')
    .replace(/'(?:[^'\\]|\\.|'')*'/g, "''");
  return [...new Set([...code.matchAll(DESTRUCTIVE)].map((m) => m[1].toUpperCase()))];
}

// required: [{name, checksum}] (arquivos). applied: [{name, checksum}] (tabela schema_migrations).
// pending = existe no código mas não no banco. changed = aplicada, mas o arquivo foi editado depois.
export function diffMigrations(required, applied) {
  const appliedMap = new Map(applied.map((m) => [m.name, m.checksum]));
  const pending = required.filter((m) => !appliedMap.has(m.name)).map((m) => m.name);
  const changed = required.filter((m) => appliedMap.has(m.name) && appliedMap.get(m.name) !== m.checksum).map((m) => m.name);
  return { pending, changed };
}
