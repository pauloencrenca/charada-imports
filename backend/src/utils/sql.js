// Pequenos auxiliares de SQL (Postgres).

// Escapa % _ \ para uso em LIKE/ILIKE (no Postgres a barra invertida já é o escape padrão):
// a busca do cliente nunca vira curinga.
export function escapeLike(value) {
  return String(value).replace(/[\\%_]/g, '\\$&');
}

// { coluna: valor } -> "INSERT INTO t (a, b) VALUES (?, ?) RETURNING id" e a lista de valores.
// Os nomes das colunas vêm sempre do código, nunca do usuário.
export function insertSql(table, row) {
  const cols = Object.keys(row);
  return [`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')}) RETURNING id`, Object.values(row)];
}

// { coluna: valor } -> "a = ?, b = ?" (para UPDATE ... SET). Os valores vão como parâmetros.
export const setSql = (row) => Object.keys(row).map((k) => `${k} = ?`).join(', ');

// Códigos de erro do Postgres (SQLSTATE).
export const isDuplicateKeyError = (err) => err?.code === '23505';
export const isForeignKeyError = (err) => err?.code === '23503';
export const isDeadlockError = (err) => err?.code === '40P01' || err?.code === '40001';
export const isMissingTableError = (err) => err?.code === '42P01';

// Busca sem acento e sem maiúsculas ("tenis" acha "Tênis"), como a collation do MySQL fazia.
// translate() é do próprio Postgres: não precisa da extensão unaccent. Use com searchPattern(texto).
const ACCENTED = 'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ';
const PLAIN = 'aaaaaeeeeiiiiooooouuuucnAAAAAEEEEIIIIOOOOOUUUUCN';
export const searchSql = (column) => `translate(${column}, '${ACCENTED}', '${PLAIN}') ILIKE ?`;
export const searchPattern = (text) => `%${escapeLike(String(text).normalize('NFD').replace(/\p{Mn}/gu, ''))}%`;
