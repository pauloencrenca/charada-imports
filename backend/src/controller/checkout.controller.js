// Rotas PÚBLICAS de carrinho, frete, CEP, checkout, pedido e aviso de pagamento (montadas em /api).
// Controller só cuida do HTTP: valida a entrada (schemas) e chama a camada app.
import { Router } from 'express';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { validate } from '../middlewares/validate.js';
import { AppError } from '../utils/AppError.js';
import { cartQuoteSchema, shippingQuoteSchema, checkoutSchema, orderCodeParamsSchema, cepParamsSchema } from './schemas/checkout.schemas.js';
import { quoteCart, quoteShippingForCart, checkout, getOrderByCode, maxInstallments, handlePaymentNotice } from '../app/checkout.app.js';
import { findAddressByCep } from '../app/cep.app.js';
import { verifyWebhookSignature } from '../domain/externalProxy/mercadoPago.proxy.js';

const router = Router();

router.get('/checkout/config', async (req, res) => {
  res.json({ mercadoPagoPublicKey: env.MP_PUBLIC_KEY || null, maxInstallments: await maxInstallments() });
});

// Confere se o CEP existe e devolve o endereço (rua, bairro, cidade, UF) para preencher o formulário.
router.get('/cep/:cep', validate({ params: cepParamsSchema }), async (req, res) => {
  res.json(await findAddressByCep(req.validated.params.cep));
});

router.post('/cart/quote', validate({ body: cartQuoteSchema }), async (req, res) => {
  res.json(await quoteCart(req.validated.body.items));
});

router.post('/shipping/quote', validate({ body: shippingQuoteSchema }), async (req, res) => {
  res.json(await quoteShippingForCart(req.validated.body));
});

router.post('/checkout', validate({ body: checkoutSchema }), async (req, res) => {
  res.status(201).json(await checkout(req.validated.body));
});

router.get('/orders/:code', validate({ params: orderCodeParamsSchema }), async (req, res) => {
  const order = await getOrderByCode(req.validated.params.code);
  if (!order) throw AppError.notFound('Pedido não encontrado');
  res.json(order);
});

// Aviso do Mercado Pago. Nunca confiamos no corpo: conferimos a assinatura e buscamos o pagamento na API.
// Respondendo erro (5xx), o Mercado Pago reenvia mais tarde.
router.post('/payments/webhook/mercadopago', async (req, res) => {
  const dataId = req.query['data.id'] ?? req.body?.data?.id;
  const valid = verifyWebhookSignature({
    signature: req.get('x-signature'), requestId: req.get('x-request-id'), dataId,
  });
  if (!valid) throw new AppError(401, 'Assinatura inválida', { code: 'invalid_signature' });
  const type = req.query.type ?? req.body?.type;
  if (type !== 'payment') return res.sendStatus(200);

  const eventId = String(req.body?.id ?? req.get('x-request-id') ?? `${dataId}:${Date.now()}`).slice(0, 80);
  const payment = await handlePaymentNotice({ eventId, paymentId: String(dataId), payload: req.body ?? {} });
  logger.info({ paymentId: payment.providerPaymentId, status: payment.status }, 'aviso de pagamento processado');
  res.sendStatus(200);
});

export default router;
