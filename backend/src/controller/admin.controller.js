// Rotas do PAINEL (/api/admin). Tudo, exceto o login, exige sessão de admin.
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { validate } from '../middlewares/validate.js';
import {
  login, logout, readSessionToken, setSessionCookie, clearSessionCookie, requireAdmin, requireJsonForWrites,
} from '../app/adminAuth.app.js';
import {
  loginSchema, idParamsSchema, adminListQuerySchema, productWriteSchema, variantWriteSchema, variantUpdateSchema,
  imageWriteSchema, imageUpdateSchema, lookupCreateSchema, lookupKindSchema, auditQuerySchema,
  adminOrdersQuerySchema, orderStatusUpdateSchema,
} from './schemas/admin.schemas.js';
import * as admin from '../app/admin.app.js';
import { listAudit } from '../app/audit.app.js';
import * as orders from '../app/adminOrders.app.js';
import { createUploadSignature } from '../domain/externalProxy/cloudinary.proxy.js';

const router = Router();
const ctx = (req) => ({ adminId: req.admin.id, ip: req.ip });
const id = validate({ params: idParamsSchema });

router.use((req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); }); // dados do painel nunca em cache
router.use(requireJsonForWrites);

// Limite extra só no login (além do bloqueio por conta): atrapalha tentativa de adivinhar senhas.
const loginLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false });

router.post('/auth/login', loginLimiter, validate({ body: loginSchema }), async (req, res) => {
  const { token, admin: user } = await login(req.validated.body, req.ip);
  setSessionCookie(res, token);
  res.json({ admin: user });
});

router.post('/auth/logout', async (req, res) => {
  await logout(readSessionToken(req));
  clearSessionCookie(res);
  res.status(204).end();
});

router.use(requireAdmin); // daqui para baixo, só com sessão

router.get('/auth/me', (req, res) => res.json({ admin: req.admin }));

// Marcas e categorias
router.get('/cadastros', async (req, res) => res.json(await admin.listLookups()));
router.post('/cadastros/:kind', validate({ params: lookupKindSchema, body: lookupCreateSchema }), async (req, res) => {
  const kind = req.validated.params.kind === 'marcas' ? 'brand' : 'category';
  res.status(201).json(await admin.createLookup(kind, req.validated.body, ctx(req)));
});

// Produtos
router.get('/products', validate({ query: adminListQuerySchema }), async (req, res) => {
  res.json(await admin.listAdminProducts(req.validated.query));
});
router.post('/products', validate({ body: productWriteSchema }), async (req, res) => {
  res.status(201).json(await admin.createProduct(req.validated.body, ctx(req)));
});
router.get('/products/:id', id, async (req, res) => res.json(await admin.getAdminProduct(req.validated.params.id)));
router.put('/products/:id', validate({ params: idParamsSchema, body: productWriteSchema }), async (req, res) => {
  res.json(await admin.updateProduct(req.validated.params.id, req.validated.body, ctx(req)));
});

// Tamanhos e estoque
router.post('/products/:id/variants', validate({ params: idParamsSchema, body: variantWriteSchema }), async (req, res) => {
  res.status(201).json(await admin.addVariant(req.validated.params.id, req.validated.body, ctx(req)));
});
router.patch('/variants/:id', validate({ params: idParamsSchema, body: variantUpdateSchema }), async (req, res) => {
  res.json(await admin.updateVariant(req.validated.params.id, req.validated.body, ctx(req)));
});

// Fotos (Cloudinary)
router.post('/uploads/signature', (req, res) => res.json(createUploadSignature()));
router.post('/products/:id/images', validate({ params: idParamsSchema, body: imageWriteSchema }), async (req, res) => {
  res.status(201).json(await admin.addImage(req.validated.params.id, req.validated.body, ctx(req)));
});
router.patch('/images/:id', validate({ params: idParamsSchema, body: imageUpdateSchema }), async (req, res) => {
  res.json(await admin.updateImage(req.validated.params.id, req.validated.body, ctx(req)));
});
router.delete('/images/:id', id, async (req, res) => res.json(await admin.deleteImage(req.validated.params.id, ctx(req))));

// Pedidos
router.get('/orders', validate({ query: adminOrdersQuerySchema }), async (req, res) => res.json(await orders.listAdminOrders(req.validated.query)));
router.get('/orders/:id', id, async (req, res) => res.json(await orders.getAdminOrder(req.validated.params.id)));
router.patch('/orders/:id/status', validate({ params: idParamsSchema, body: orderStatusUpdateSchema }), async (req, res) => {
  res.json(await orders.updateOrderStatus(req.validated.params.id, req.validated.body, ctx(req)));
});

// Auditoria
router.get('/audit-logs', validate({ query: auditQuerySchema }), async (req, res) => {
  res.json({ items: await listAudit(req.validated.query) });
});

export default router;
