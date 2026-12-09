// Cloudinary com upload DIRETO do navegador: a API só assina o pedido (o segredo nunca sai do servidor),
// o navegador envia o arquivo ao Cloudinary e depois manda para a API o public_id e a url devolvidos.
// Doc: https://cloudinary.com/documentation/authentication_signatures
import { createHash } from 'node:crypto';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../utils/AppError.js';

export const isCloudinaryConfigured = () =>
  Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);

// Assinatura: parâmetros em ordem alfabética "a=1&b=2" + api_secret, em SHA-1 hex.
export function signParams(params, secret) {
  const toSign = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&');
  return createHash('sha1').update(toSign + secret).digest('hex');
}

export const ALLOWED_FORMATS = 'jpg,jpeg,png,webp,avif';

export function createUploadSignature(now = Date.now()) {
  if (!isCloudinaryConfigured()) {
    throw new AppError(503, 'Envio de fotos indisponível: configure as chaves do Cloudinary', { code: 'cloudinary_off' });
  }
  // allowed_formats entra na assinatura: o Cloudinary recusa qualquer outro tipo de arquivo, mesmo com a chave em mãos.
  const params = { allowed_formats: ALLOWED_FORMATS, folder: env.CLOUDINARY_FOLDER, timestamp: Math.floor(now / 1000) };
  return {
    cloudName: env.CLOUDINARY_CLOUD_NAME,
    apiKey: env.CLOUDINARY_API_KEY,
    ...params,
    signature: signParams(params, env.CLOUDINARY_API_SECRET),
  };
}

// Só aceitamos imagens da NOSSA conta e da NOSSA pasta (ninguém cadastra foto de terceiros pelo painel).
export function isOwnImage({ url, publicId }) {
  if (!isCloudinaryConfigured()) return false;
  return url.startsWith(`https://res.cloudinary.com/${env.CLOUDINARY_CLOUD_NAME}/image/upload/`)
    && publicId.startsWith(`${env.CLOUDINARY_FOLDER}/`);
}

// Apaga do Cloudinary depois que a foto saiu do banco. Falha só vai para o log: o produto já está correto.
export async function destroyImage(publicId) {
  if (!isCloudinaryConfigured()) return;
  const params = { public_id: publicId, timestamp: Math.floor(Date.now() / 1000) };
  const body = new URLSearchParams({ ...params, api_key: env.CLOUDINARY_API_KEY, signature: signParams(params, env.CLOUDINARY_API_SECRET) });
  try {
    const res = await fetch(`https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/destroy`, { method: 'POST', body });
    if (!res.ok) logger.warn({ publicId, status: res.status }, 'Cloudinary não apagou a imagem');
  } catch (err) {
    logger.warn({ publicId, err: err.message }, 'Cloudinary não apagou a imagem');
  }
}

// Envio feito pelo SERVIDOR (importação por pasta). public_id fixo: reenviar o mesmo arquivo substitui, não duplica.
export async function uploadFromServer(buffer, fileName, publicId) {
  if (!isCloudinaryConfigured()) throw new Error('Configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY e CLOUDINARY_API_SECRET');
  const params = { public_id: publicId, timestamp: Math.floor(Date.now() / 1000) };
  const form = new FormData();
  form.append('file', new Blob([buffer]), fileName);
  for (const [k, v] of Object.entries(params)) form.append(k, String(v));
  form.append('api_key', env.CLOUDINARY_API_KEY);
  form.append('signature', signParams(params, env.CLOUDINARY_API_SECRET));
  const res = await fetch(`https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/upload`, { method: 'POST', body: form });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error?.message ?? `Cloudinary respondeu ${res.status}`);
  return { publicId: body.public_id, url: body.secure_url, width: body.width, height: body.height };
}
