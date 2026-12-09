// Contas de cliente da loja: cadastro, login e sessão em cookie httpOnly (mesmo esquema do painel).
// A tela /entrar é uma só: se o e-mail for de um admin, o login segue pelo fluxo do painel
// (com bloqueio por tentativas e auditoria) e o admin continua podendo navegar na loja normalmente.
import { randomBytes } from 'node:crypto';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { AppError } from '../utils/AppError.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { isDuplicateKeyError } from '../utils/sql.js';
import * as adminAuth from './adminAuth.app.js';
import * as adminRepo from '../domain/repository/adminAuth.repository.js';
import * as repo from '../domain/repository/customerAuth.repository.js';

export const CUSTOMER_COOKIE = 'charada_cliente';
export const CUSTOMER_SESSION_DAYS = 30;
const DUMMY_HASH = `scrypt$${'0'.repeat(32)}$${'0'.repeat(128)}`;
const badLogin = () => new AppError(401, 'E-mail ou senha incorretos', { code: 'invalid_credentials' });
const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: env.APP_ENV === 'production', path: '/' };

async function startSession(account) {
  const token = randomBytes(32).toString('base64url');
  await repo.insertSession(adminAuth.hashToken(token), account.id, CUSTOMER_SESSION_DAYS);
  await repo.touchLastLogin(account.id);
  await repo.deleteExpiredSessions(); // limpeza oportunista
  return { token, cliente: { id: account.id, name: account.name, email: account.email } };
}

export async function register({ name, email, password }) {
  // E-mail de admin não vira conta de cliente, mas a resposta imita um cadastro feito (sem sessão),
  // para o cadastro não revelar qual e-mail é do painel.
  // shortcut: e-mail de cliente já cadastrado ainda responde 409; trocar por confirmação por e-mail quando a loja enviar e-mails.
  if (await adminRepo.findAdminByEmail(email)) return { token: null, cliente: { id: 0, name, email } };
  try {
    const id = await repo.insertAccount({ name, email, passwordHash: await hashPassword(password) });
    return await startSession({ id, name, email });
  } catch (err) {
    if (isDuplicateKeyError(err)) throw AppError.conflict('Este e-mail já tem cadastro. Use Entrar.');
    throw err;
  }
}

// Devolve { tipo: 'admin', token, admin } ou { tipo: 'cliente', token, cliente }.
export async function login({ email, password }, ip) {
  if (await adminRepo.findAdminByEmail(email)) {
    const { token, admin } = await adminAuth.login({ email, password }, ip);
    return { tipo: 'admin', token, admin };
  }
  // shortcut: cliente não tem bloqueio por conta+IP como o admin, só o limite de requisições da rota; criar se houver abuso.
  const account = await repo.findAccountByEmail(email);
  const ok = await verifyPassword(password, account?.password_hash ?? DUMMY_HASH);
  if (!account || !account.active || !ok) {
    // Registro de tentativa errada (sem e-mail nem senha no log): picos por IP indicam ataque de força bruta.
    logger.warn({ ip, conta: Boolean(account) }, 'login de cliente recusado');
    throw badLogin();
  }
  return { tipo: 'cliente', ...(await startSession(account)) };
}

export async function logout(req) {
  const token = adminAuth.readSessionToken(req, CUSTOMER_COOKIE);
  if (token) await repo.deleteSession(adminAuth.hashToken(token));
  await adminAuth.logout(adminAuth.readSessionToken(req));
}

export async function currentCustomer(req) {
  const token = adminAuth.readSessionToken(req, CUSTOMER_COOKIE);
  const row = token ? await repo.findActiveSession(adminAuth.hashToken(token)) : null;
  return row ? { id: row.id, name: row.name, email: row.email } : null;
}

export const setCustomerCookie = (res, token) => res.cookie(CUSTOMER_COOKIE, token, { ...cookieOptions, maxAge: CUSTOMER_SESSION_DAYS * 86400_000 });
export const clearCustomerCookie = (res) => res.clearCookie(CUSTOMER_COOKIE, cookieOptions);
