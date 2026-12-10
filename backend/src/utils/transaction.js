import { isDeadlockError } from './sql.js';

// Executa fn(conn) dentro de uma transação Postgres: tudo dá certo (COMMIT) ou nada vale (ROLLBACK).
// OBRIGATÓRIO para reservar, baixar e devolver estoque e para criar pedidos.
//
// Regras para quem usar (Etapas 6 em diante):
//  1) Use SEMPRE o `conn` recebido, nunca o pool, dentro de fn.
//  2) Ordem fixa de travas para evitar deadlock: primeiro o pedido, depois as variantes
//     em ordem crescente de id (SELECT ... FOR UPDATE).
//  3) fn pode ser executada de novo se o Postgres detectar deadlock (até `retries` vezes):
//     não faça efeitos externos (e-mail, chamadas a APIs) dentro dela.
export async function withTransaction(pool, fn, { retries = 2 } = {}) {
  for (let attempt = 0; ; attempt++) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const result = await fn(conn);
      await conn.commit();
      return result;
    } catch (err) {
      try { await conn.rollback(); } catch { /* conexão já perdida: o erro original é o que importa */ }
      if (isDeadlockError(err) && attempt < retries) continue;
      throw err;
    } finally {
      conn.release(); // sempre devolve a conexão ao pool
    }
  }
}
