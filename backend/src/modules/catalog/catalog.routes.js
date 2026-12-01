// Rotas PÚBLICAS do catálogo (somente leitura).
import { Router } from 'express';
import { env } from '../../config/env.js';
import { validate } from '../../middlewares/validate.js';
import { AppError } from '../../utils/AppError.js';
import { listQuerySchema, slugParamsSchema, categoriesQuerySchema } from './catalog.schemas.js';
import { listProducts, getProductBySlug, listCategories, listBrands, listBanners } from './catalog.service.js';

const router = Router();
const options = { includeDemo: env.APP_ENV !== 'production' }; // [DEMO] nunca aparece em produção

router.get('/products', validate({ query: listQuerySchema }), async (req, res) => {
  res.json(await listProducts(req.validated.query, options));
});

router.get('/products/:slug', validate({ params: slugParamsSchema }), async (req, res) => {
  const product = await getProductBySlug(req.validated.params.slug, options);
  if (!product) throw AppError.notFound('Produto não encontrado');
  res.json(product);
});

// ?marca=nike: só as famílias (categorias) com produto dessa marca.
router.get('/categories', validate({ query: categoriesQuerySchema }), async (req, res) => {
  res.json({ items: await listCategories(options, req.validated.query.marca) });
});

router.get('/brands', async (req, res) => {
  res.json({ items: await listBrands() }); // nunca [DEMO], nem em desenvolvimento
});

router.get('/banners', async (req, res) => {
  res.json({ items: await listBanners(options) });
});

export default router;
