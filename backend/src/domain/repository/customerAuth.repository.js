// Acesso ao banco das contas de cliente (customer_accounts, customer_sessions).
import { db } from '../../config/db.js';

export async function findAccountByEmail(email) {
  const [[row]] = await db.query('SELECT id, name, email, password_hash, active FROM customer_accounts WHERE email = ?', [email]);
  return row ?? null;
}

export async function insertAccount({ name, email, passwordHash }) {
  const [r] = await db.query('INSERT INTO customer_accounts (name, email, password_hash) VALUES (?, ?, ?)', [name, email, passwordHash]);
  return r.insertId;
}

export const insertSession = (tokenHash, accountId, days) =>
  db.query('INSERT INTO customer_sessions (token_hash, account_id, expires_at) VALUES (?, ?, UTC_TIMESTAMP() + INTERVAL ? DAY)', [tokenHash, accountId, days]);
export const touchLastLogin = (id) => db.query('UPDATE customer_accounts SET last_login_at = UTC_TIMESTAMP() WHERE id = ?', [id]);
export const deleteExpiredSessions = () => db.query('DELETE FROM customer_sessions WHERE expires_at < UTC_TIMESTAMP() LIMIT 100');
export const deleteSession = (tokenHash) => db.query('DELETE FROM customer_sessions WHERE token_hash = ?', [tokenHash]);

export async function findActiveSession(tokenHash) {
  const [[row]] = await db.query(
    `SELECT a.id, a.name, a.email FROM customer_sessions s JOIN customer_accounts a ON a.id = s.account_id
     WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP() AND a.active = 1`,
    [tokenHash]
  );
  return row ?? null;
}
