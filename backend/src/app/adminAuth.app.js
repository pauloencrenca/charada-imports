// Login do painel: senha (scrypt) + sessão em cookie httpOnly. O banco guarda só o hash do token.
// Proteções: bloqueio do IP após MAX_FAILED tentativas erradas na mesma conta, cookie SameSite=Strict e, em escrita,
// exigência de JSON (um formulário de outro site não consegue enviar JSON sem passar pelo CORS).
import { randomBytes, createHash } from 'node:crypto';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { AppError } from '../utils/AppError.js';
import { verifyPassword } from '../utils/password.js';
import { db } from '../config/db.js';
import { recordAudit } from './audit.app.js';
import * as repo from '../domain/repository/adminAuth.repository.js';

export const SESSION_COOKIE = 'charada_admin';
export const SESSION_HOURS = 8;
export const MAX_FAILED = 5;
export const LOCK_MINUTES = 15;
// Hash fixo para gastar o mesmo tempo quando o e-mail não existe (não revela quais e-mails são válidos).
const DUMMY_HASH = `scrypt$${'0'.repeat(32)}$${'0'.repeat(128)}`;

export const hashToken = (token) => createHash('sha256').update(token).digest('hex');

const unauthorized = () => new AppError(401, 'Faça login para continuar', { code: 'unauthorized' });
const badLogin = () => new AppError(401, 'E-mail ou senha incorretos', { code: 'invalid_credentials' });

export async function login({ email, password }, ip) {
  const admin = await repo.findAdminByEmail(email);
  const ok = await verifyPassword(password, admin?.password_hash ?? DUMMY_HASH);
  if (!admin || !admin.active) throw badLogin();
  // O bloqueio vale para a dupla conta + IP: outro IP (o dono em outra rede) continua entrando.
  const ipKey = String(ip ?? '');
  if (await repo.isLocked(admin.id, ipKey)) {
    throw new AppError(423, `Acesso bloqueado por excesso de tentativas. Tente de novo em até ${LOCK_MINUTES} minutos.`, { code: 'locked' });
  }
  if (!ok) {
    await repo.countFailedAttempt(admin.id, ipKey);
    // Ao bloquear, o contador zera: depois do bloqueio o IP tem de novo MAX_FAILED tentativas.
    const lock = await repo.lockIfTooMany(admin.id, ipKey, MAX_FAILED, LOCK_MINUTES);
    await recordAudit(db, { adminId: admin.id, ip }, lock ? 'admin.locked' : 'admin.login_failed', 'admin_user', admin.id);
    logger.warn({ ip, adminId: admin.id, bloqueado: lock }, lock ? 'login do painel BLOQUEADO por excesso de tentativas' : 'login do painel recusado');
    throw badLogin();
  }

  const token = randomBytes(32).toString('base64url');
  await repo.insertSession(hashToken(token), admin.id, SESSION_HOURS, ip);
  await repo.touchLastLogin(admin.id);
  await repo.clearAttempts(admin.id, ipKey);
  await repo.deleteExpiredSessions(); // limpeza oportunista (evita a tabela crescer para sempre)
  await recordAudit(db, { adminId: admin.id, ip }, 'admin.login', 'admin_user', admin.id);
  return { token, admin: { id: admin.id, email: admin.email } };
}

export async function logout(token) {
  if (token) await repo.deleteSession(hashToken(token));
}

export function readSessionToken(req, cookieName = SESSION_COOKIE) {
  for (const part of String(req.headers.cookie ?? '').split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === cookieName) return rest.join('=') || null;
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

// Admin da sessão atual, ou null (para a loja saber se mostra o link do painel).
export async function currentAdmin(req) {
  const token = readSessionToken(req);
  const row = token ? await repo.findActiveSession(hashToken(token)) : null;
  return row ? { id: row.id, email: row.email } : null;
}

// Middleware: só passa com sessão válida de admin ativo. Coloca o admin em req.admin.
export async function requireAdmin(req, res, next) {
  req.admin = await currentAdmin(req);
  next(req.admin ? undefined : unauthorized());
}

// Escrita no painel só com corpo JSON (bloqueia formulários de outros sites: CSRF).
export function requireJsonForWrites(req, res, next) {
  // DELETE sem corpo é seguro: formulário HTML só envia GET/POST e fetch de outro site passa pelo CORS.
  if (['GET', 'HEAD', 'OPTIONS', 'DELETE'].includes(req.method) || req.is('application/json')) return next();
  next(new AppError(415, 'Envie os dados em JSON', { code: 'json_required' }));
}
