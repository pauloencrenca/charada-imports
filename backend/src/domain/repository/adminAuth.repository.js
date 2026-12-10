// Acesso ao banco do login do painel (admin_users, admin_sessions, admin_login_attempts).
import { db } from '../../config/db.js';

export async function findAdminByEmail(email) {
  const [[admin]] = await db.query('SELECT id, email, password_hash, active FROM admin_users WHERE email = ?', [email]);
  return admin ?? null;
}

export async function isLocked(adminId, ip) {
  const [[attempt]] = await db.query(
    'SELECT locked_until > NOW() AS locked FROM admin_login_attempts WHERE admin_user_id = ? AND ip = ?', [adminId, ip]
  );
  return Boolean(attempt?.locked);
}

// Contagem atômica no banco: tentativas simultâneas não sobrescrevem umas às outras.
export const countFailedAttempt = (adminId, ip) =>
  db.query('INSERT INTO admin_login_attempts (admin_user_id, ip, failed) VALUES (?, ?, 1) ON CONFLICT (admin_user_id, ip) DO UPDATE SET failed = admin_login_attempts.failed + 1', [adminId, ip]);

// Bloqueia ao atingir o limite e zera o contador. Devolve true se bloqueou agora.
export async function lockIfTooMany(adminId, ip, maxFailed, minutes) {
  const [r] = await db.query(
    'UPDATE admin_login_attempts SET failed = 0, locked_until = NOW() + make_interval(mins => ?) WHERE admin_user_id = ? AND ip = ? AND failed >= ?',
    [minutes, adminId, ip, maxFailed]
  );
  return r.affectedRows > 0;
}

export const insertSession = (tokenHash, adminId, hours, ip) =>
  db.query('INSERT INTO admin_sessions (token_hash, admin_user_id, expires_at, ip) VALUES (?, ?, NOW() + make_interval(hours => ?), ?)', [tokenHash, adminId, hours, ip]);
export const touchLastLogin = (adminId) => db.query('UPDATE admin_users SET last_login_at = NOW() WHERE id = ?', [adminId]);
export const clearAttempts = (adminId, ip) => db.query('DELETE FROM admin_login_attempts WHERE admin_user_id = ? AND ip = ?', [adminId, ip]);
export const deleteExpiredSessions = () => db.query('DELETE FROM admin_sessions WHERE token_hash IN (SELECT token_hash FROM admin_sessions WHERE expires_at < NOW() LIMIT 100)');
export const deleteSession = (tokenHash) => db.query('DELETE FROM admin_sessions WHERE token_hash = ?', [tokenHash]);

export async function findActiveSession(tokenHash) {
  const [[row]] = await db.query(
    `SELECT a.id, a.email FROM admin_sessions s JOIN admin_users a ON a.id = s.admin_user_id
     WHERE s.token_hash = ? AND s.expires_at > NOW() AND a.active = 1`,
    [tokenHash]
  );
  return row ?? null;
}
