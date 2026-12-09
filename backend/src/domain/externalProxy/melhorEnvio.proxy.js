// Cotação de frete no Melhor Envio (Correios e transportadoras numa API só).
// Doc: https://docs.melhorenvio.com.br (POST /api/v2/me/shipment/calculate)
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';

// Caixa de calçado padrão (cm/kg). shortcut: medida fixa por par; quando houver produtos de tamanhos
// muito diferentes (botas, chinelos), cadastrar peso/medidas por produto.
export const SHOE_BOX = { width: 22, height: 13, length: 33, weight: 1 };

const baseUrl = () => (env.MELHOR_ENVIO_SANDBOX ? 'https://sandbox.melhorenvio.com.br' : 'https://www.melhorenvio.com.br');

// Retorna [{ id, carrier, service, priceCents, days }] só com as opções disponíveis para o CEP.
export async function quoteShipping({ fromCep, toCep, quantity, insuranceCents }) {
  if (!env.MELHOR_ENVIO_TOKEN) throw new AppError(503, 'Cálculo de frete não configurado', { code: 'shipping_unavailable' });
  let res;
  try {
    res = await fetch(`${baseUrl()}/api/v2/me/shipment/calculate`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.MELHOR_ENVIO_TOKEN}`,
        'User-Agent': env.MELHOR_ENVIO_USER_AGENT,
      },
      body: JSON.stringify({
        from: { postal_code: fromCep },
        to: { postal_code: toCep },
        products: [{ id: 'calcado', ...SHOE_BOX, insurance_value: insuranceCents / quantity / 100, quantity }],
      }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new AppError(502, 'Serviço de frete indisponível. Tente de novo em instantes.', { code: 'shipping_unavailable' });
  }
  const unavailable = () => new AppError(502, 'Serviço de frete indisponível. Tente de novo em instantes.', { code: 'shipping_unavailable' });
  if (!res.ok) throw unavailable();
  const options = await res.json().catch(() => null);
  if (!Array.isArray(options)) throw unavailable(); // resposta fora do formato esperado vira 502, não 500
  return options
    .filter((o) => !o.error && (o.custom_price ?? o.price))
    .map((o) => ({
      id: String(o.id),
      carrier: o.company?.name ?? '',
      service: o.name,
      priceCents: Math.round(Number(o.custom_price ?? o.price) * 100),
      days: o.custom_delivery_time ?? o.delivery_time ?? null,
    }))
    .sort((a, b) => a.priceCents - b.priceCents);
}
