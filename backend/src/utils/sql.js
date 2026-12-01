// Pequenos auxiliares de SQL.

// Escapa % _ \ para uso em LIKE ... ESCAPE '\\' (a busca do cliente nunca vira curinga).
export function escapeLike(value) {
  return String(value).replace(/[\\%_]/g, '\\$&');
}

export const isDuplicateKeyError = (err) => err?.errno === 1062 || err?.code === 'ER_DUP_ENTRY';
export const isDeadlockError = (err) => err?.errno === 1213 || err?.code === 'ER_LOCK_DEADLOCK';
