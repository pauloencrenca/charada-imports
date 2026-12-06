// Pagamentos no Mercado Pago (checkout transparente): Pix e cartão.
// O número do cartão NUNCA passa pela nossa API: o navegador gera um token com o SDK MercadoPago.js.
// Doc: https://www.mercadopago.com.br/developers/pt/reference/payments/_payments/post
import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { centsToDecimalString } from '../../utils/money.js';

const API = 'https://api.mercadopago.com/v1/payments';

async function call(url, { method = 'GET', body, idempotencyKey } = {}) {
  if (!env.MP_ACCESS_TOKEN) throw new AppError(503, 'Pagamento não configurado', { code: 'payment_unavailable' });
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${env.MP_ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
        ...(idempotencyKey ? { 'X-Idempotency-Key': idempotencyKey } : {}),
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new AppError(502, 'Serviço de pagamento indisponível', { code: 'payment_unavailable' });
  }
  const data = await res.json().catch(() => ({}));
  // 4xx do Mercado Pago com corpo = dados recusados (ex.: token de cartão inválido)
  if (res.status >= 400 && res.status < 500) {
    throw new AppError(422, 'Pagamento recusado pelo provedor', { code: 'payment_rejected', details: { reason: data.message } });
  }
  if (!res.ok) throw new AppError(502, 'Serviço de pagamento indisponível', { code: 'payment_unavailable' });
  return data;
}

// Formato comum que o restante do sistema usa (independe do provedor).
export function toPayment(p) {
  const tx = p.point_of_interaction?.transaction_data;
  return {
    providerPaymentId: String(p.id),
    status: p.status, // pending | approved | authorized | in_process | in_mediation | rejected | cancelled | refunded | charged_back
    statusDetail: p.status_detail ?? null,
    externalReference: p.external_reference ?? null,
    amountCents: Math.round(Number(p.transaction_amount) * 100),
    installments: p.installments ?? 1,
    cardBrand: p.payment_method_id && p.payment_method_id !== 'pix' ? p.payment_method_id : null,
    cardLast4: p.card?.last_four_digits ?? null,
    pixQrCode: tx?.qr_code ?? null,
    pixQrCodeBase64: tx?.qr_code_base64 ?? null,
    pixExpiresAt: p.date_of_expiration ? new Date(p.date_of_expiration) : null,
  };
}

function common(order, customer) {
  const [firstName, ...rest] = customer.name.trim().split(/\s+/);
  return {
    transaction_amount: Number(centsToDecimalString(order.totalCents)),
    description: `Pedido ${order.code} - Charada Imports`,
    external_reference: order.code,
    ...(env.PUBLIC_API_URL ? { notification_url: `${env.PUBLIC_API_URL}/api/payments/webhook/mercadopago` } : {}),
    payer: {
      email: customer.email,
      first_name: firstName,
      last_name: rest.join(' ') || undefined,
      identification: { type: customer.cpf.length === 14 ? 'CNPJ' : 'CPF', number: customer.cpf },
    },
  };
}

export async function createPixPayment({ order, customer, expiresAt }) {
  const p = await call(API, {
    method: 'POST',
    idempotencyKey: `${order.code}-pix`,
    body: { ...common(order, customer), payment_method_id: 'pix', date_of_expiration: expiresAt.toISOString() },
  });
  return toPayment(p);
}

export async function createCardPayment({ order, customer, card }) {
  const p = await call(API, {
    method: 'POST',
    idempotencyKey: `${order.code}-card`,
    body: {
      ...common(order, customer),
      token: card.token,
      installments: card.installments,
      payment_method_id: card.paymentMethodId,
      ...(card.issuerId ? { issuer_id: card.issuerId } : {}),
      statement_descriptor: 'CHARADA IMPORTS',
    },
  });
  return toPayment(p);
}

export async function getPayment(id) {
  return toPayment(await call(`${API}/${encodeURIComponent(id)}`));
}

// Confere a assinatura do aviso (cabeçalho x-signature: "ts=...,v1=...").
// Doc: https://www.mercadopago.com.br/developers/pt/docs/your-integrations/notifications/webhooks
export function verifyWebhookSignature({ signature, requestId, dataId, secret = env.MP_WEBHOOK_SECRET }) {
  if (!secret || !signature || !dataId) return false;
  const parts = Object.fromEntries(String(signature).split(',').map((kv) => kv.trim().split('=')));
  if (!parts.ts || !parts.v1) return false;
  const manifest = `id:${String(dataId).toLowerCase()};${requestId ? `request-id:${requestId};` : ''}ts:${parts.ts};`;
  const expected = createHmac('sha256', secret).update(manifest).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(parts.v1));
  return a.length === b.length && timingSafeEqual(a, b);
}
