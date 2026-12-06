// Rotas da conta na loja (/api/conta): cadastro, login (cliente ou admin), sair e "quem sou eu".
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { validate } from '../middlewares/validate.js';
import { loginSchema, registerSchema } from './schemas/conta.schemas.js';
import { requireJsonForWrites, setSessionCookie, clearSessionCookie, currentAdmin } from '../app/adminAuth.app.js';
import * as conta from '../app/customerAuth.app.js';

const router = Router();
router.use((req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
router.use(requireJsonForWrites); // CSRF: escrita só com JSON

const authLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false });

router.post('/cadastro', authLimiter, validate({ body: registerSchema }), async (req, res) => {
  const { token, cliente } = await conta.register(req.validated.body);
  if (token) conta.setCustomerCookie(res, token);
  res.status(201).json({ tipo: 'cliente', cliente });
});

router.post('/login', authLimiter, validate({ body: loginSchema }), async (req, res) => {
  const { tipo, token, ...user } = await conta.login(req.validated.body, req.ip);
  if (tipo === 'admin') setSessionCookie(res, token);
  else conta.setCustomerCookie(res, token);
  res.json({ tipo, ...user });
});

router.post('/logout', async (req, res) => {
  await conta.logout(req);
  conta.clearCustomerCookie(res);
  clearSessionCookie(res);
  res.status(204).end();
});

// Sempre 200: { cliente, admin } com null para quem não está logado.
router.get('/me', async (req, res) => {
  const [cliente, admin] = await Promise.all([conta.currentCustomer(req), currentAdmin(req)]);
  res.json({ cliente, admin });
});

export default router;
