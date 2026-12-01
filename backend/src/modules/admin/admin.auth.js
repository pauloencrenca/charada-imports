// Login do painel: senha (scrypt) + sessão em cookie httpOnly. O banco guarda só o hash do token.
// Proteções: bloqueio do IP após MAX_FAILED tentativas erradas na mesma conta, cookie SameSite=Strict e, em escrita,
// exigência de JSON (um formulário de outro site não consegue enviar JSON sem passar pelo CORS).
import { randomBytes, createHash } from 'node:crypto';
import { db } from '../../config/db.js';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { verifyPassword } from '../../utils/password.js';
import { recordAudit } from './audit.js';

export const SESSION_COOKIE = 'charada_admin';
export const SESSION_HOURS = 8;
export const MAX_FAILED = 5;
export const LOCK_MINUTES = 15;
// Hash fixo para gastar o mesmo tempo quando o e-mail não existe (não revela quais e-mails são válidos).
const DUMMY_HASH = `scrypt$${'0'.repeat(32)}$${'0'.repeat(128)}`;

const hashToken = (token) => createHash('sha256').update(token).digest('hex');

const unauthorized = () => new AppError(401, 'Faça login para continuar', { code: 'unauthorized' });
const badLogin = () => new AppError(401, 'E-mail ou senha incorretos', { code: 'invalid_credentials' });

export async function login({ email, password }, ip) {
  const [[admin]] = await db.query('SELECT id, email, password_hash, active FROM admin_users WHERE email = ?', [email]);
  const ok = await verifyPassword(password, admin?.password_hash ?? DUMMY_HASH);
  if (!admin || !admin.active) throw badLogin();
  // O bloqueio vale para a dupla conta + IP: outro IP (o dono em outra rede) continua entrando.
  const ipKey = String(ip ?? '');
  const [[attempt]] = await db.query(
    'SELECT locked_until > UTC_TIMESTAMP() AS locked FROM admin_login_attempts WHERE admin_user_id = ? AND ip = ?',
    [admin.id, ipKey]
  );
  if (attempt?.locked) {
    throw new AppError(423, `Acesso bloqueado por excesso de tentativas. Tente de novo em até ${LOCK_MINUTES} minutos.`, { code: 'locked' });
  }
  if (!ok) {
    // Contagem atômica no banco: tentativas simultâneas não sobrescrevem umas às outras.
    await db.query(
      'INSERT INTO admin_login_attempts (admin_user_id, ip, failed) VALUES (?, ?, 1) ON DUPLICATE KEY UPDATE failed = failed + 1',
      [admin.id, ipKey]
    );
    // Ao bloquear, o contador zera: depois do bloqueio o IP tem de novo MAX_FAILED tentativas.
    const [locked] = await db.query(
      'UPDATE admin_login_attempts SET failed = 0, locked_until = UTC_TIMESTAMP() + INTERVAL ? MINUTE WHERE admin_user_id = ? AND ip = ? AND failed >= ?',
      [LOCK_MINUTES, admin.id, ipKey, MAX_FAILED]
    );
    const lock = locked.affectedRows > 0;
    await recordAudit(db, { adminId: admin.id, ip }, lock ? 'admin.locked' : 'admin.login_failed', 'admin_user', admin.id);
    throw badLogin();
  }

  const token = randomBytes(32).toString('base64url');
  await db.query(
    'INSERT INTO admin_sessions (token_hash, admin_user_id, expires_at, ip) VALUES (?, ?, UTC_TIMESTAMP() + INTERVAL ? HOUR, ?)',
    [hashToken(token), admin.id, SESSION_HOURS, ip]
  );
  await db.query('UPDATE admin_users SET last_login_at = UTC_TIMESTAMP() WHERE id = ?', [admin.id]);
  await db.query('DELETE FROM admin_login_attempts WHERE admin_user_id = ? AND ip = ?', [admin.id, ipKey]);
  // Limpeza oportunista de sessões vencidas (evita a tabela crescer para sempre).
  await db.query('DELETE FROM admin_sessions WHERE expires_at < UTC_TIMESTAMP() LIMIT 100');
  await recordAudit(db, { adminId: admin.id, ip }, 'admin.login', 'admin_user', admin.id);
  return { token, admin: { id: admin.id, email: admin.email } };
}

export async function logout(token) {
  if (token) await db.query('DELETE FROM admin_sessions WHERE token_hash = ?', [hashToken(token)]);
}

export function readSessionToken(req) {
  for (const part of String(req.headers.cookie ?? '').split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === SESSION_COOKIE) return rest.join('=') || null;
  }
  return null;
}

export function setSessionCookie(res, token) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: env.APP_ENV === 'production',
    path: '/',
    maxAge: SESSION_HOURS * 3600_000,
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE, { httpOnly: true, sameSite: 'strict', secure: env.APP_ENV === 'production', path: '/' });
}

// Middleware: só passa com sessão válida de admin ativo. Coloca o admin em req.admin.
export async function requireAdmin(req, res, next) {
  const token = readSessionToken(req);
  if (!token) return next(unauthorized());
  const [[row]] = await db.query(
    `SELECT a.id, a.email FROM admin_sessions s JOIN admin_users a ON a.id = s.admin_user_id
     WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP() AND a.active = 1`,
    [hashToken(token)]
  );
  if (!row) return next(unauthorized());
  req.admin = { id: row.id, email: row.email };
  next();
}

// Escrita no painel só com corpo JSON (bloqueia formulários de outros sites: CSRF).
export function requireJsonForWrites(req, res, next) {
  // DELETE sem corpo é seguro: formulário HTML só envia GET/POST e fetch de outro site passa pelo CORS.
  if (['GET', 'HEAD', 'OPTIONS', 'DELETE'].includes(req.method) || req.is('application/json')) return next();
  next(new AppError(415, 'Envie os dados em JSON', { code: 'json_required' }));
}
