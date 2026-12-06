// Regras de validação do catálogo. Os schemas de ESCRITA (product/variant/image) ficam prontos
// para o painel administrativo (Etapa 4); os de LEITURA (query) são usados já pela API pública.
import { z } from 'zod';
import { isValidShoeSize, MIN_SIZE, MAX_SIZE } from '../../domain/catalog.domain.js';

export const MAX_PAGE_SIZE = 48;
export const DEFAULT_PAGE_SIZE = 24;
export const SORT_OPTIONS = ['recentes', 'menor-preco', 'maior-preco', 'nome'];
export const ALLOWED_IMAGE_HOSTS = ['res.cloudinary.com']; // confirmar na integração (Etapa 4)

export const slugSchema = z
  .string()
  .min(1, 'Informe o slug')
  .max(190, 'Slug muito longo')
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug inválido (use letras minúsculas, números e hífens)');

const sizeMessage = `Tamanho inválido (use ${MIN_SIZE} a ${MAX_SIZE}, inteiro ou meio número)`;
// Na URL aceitamos "40,5" ou "40.5"
const sizeFromQuery = z.string().transform((s) => s.replace(',', '.')).pipe(z.coerce.number().refine(isValidShoeSize, sizeMessage));
const reais = z.coerce.number().int('Informe um valor inteiro em reais').min(0).max(100000);

// ---------- LEITURA: GET /api/catalog/products ----------
export const listQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(10000).optional(),
    limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE, `O limite máximo é ${MAX_PAGE_SIZE}`).optional(),
    categoria: slugSchema.optional(),
    marca: slugSchema.optional(),
    tamanho: sizeFromQuery.optional(),
    precoMin: reais.optional(),
    precoMax: reais.optional(),
    q: z.string().trim().min(2, 'A busca precisa de ao menos 2 caracteres').max(80, 'Busca muito longa').optional(),
    destaque: z.enum(['1', 'true']).optional(),
    ordem: z.enum(SORT_OPTIONS).optional(),
  })
  .refine((d) => d.precoMin === undefined || d.precoMax === undefined || d.precoMin <= d.precoMax, {
    message: 'precoMin não pode ser maior que precoMax',
    path: ['precoMin'],
  })
  .transform((d) => ({
    page: d.page ?? 1,
    limit: d.limit ?? DEFAULT_PAGE_SIZE,
    category: d.categoria,
    brand: d.marca,
    size: d.tamanho,
    minPriceCents: d.precoMin === undefined ? undefined : d.precoMin * 100,
    maxPriceCents: d.precoMax === undefined ? undefined : d.precoMax * 100,
    search: d.q,
    featured: d.destaque !== undefined,
    order: d.ordem ?? 'recentes',
  }));

export const slugParamsSchema = z.object({ slug: slugSchema });
export const categoriesQuerySchema = z.object({ marca: slugSchema.optional() });

// ---------- ESCRITA (admin, Etapa 4) ----------
const isoDate = z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Data inválida');
const positiveId = z.number().int().positive();

export const productWriteSchema = z
  .object({
    name: z.string().trim().min(2, 'Nome muito curto').max(160, 'Nome muito longo'),
    brandId: positiveId,
    categoryId: positiveId,
    shortDescription: z.string().trim().max(255).nullish(),
    description: z.string().trim().max(5000).nullish(),
    priceCents: z.number().int().min(1, 'Preço deve ser maior que zero').max(99_999_999),
    promoPriceCents: z.number().int().min(1).max(99_999_999).nullish(),
    promoStartsAt: isoDate.nullish(),
    promoEndsAt: isoDate.nullish(),
    status: z.enum(['draft', 'active', 'inactive']).default('draft'),
    isFeatured: z.boolean().default(false),
  })
  .refine((d) => d.promoPriceCents == null || d.promoPriceCents < d.priceCents, {
    message: 'O preço promocional deve ser menor que o preço normal',
    path: ['promoPriceCents'],
  })
  .refine((d) => !d.promoStartsAt || !d.promoEndsAt || Date.parse(d.promoEndsAt) > Date.parse(d.promoStartsAt), {
    message: 'O fim da promoção deve ser depois do início',
    path: ['promoEndsAt'],
  });

export const variantWriteSchema = z.object({
  size: z.number().refine(isValidShoeSize, sizeMessage),
  sku: z.string().regex(/^[A-Za-z0-9._-]{1,64}$/, 'SKU inválido').nullish(),
  stockQty: z.number().int().min(0, 'Estoque não pode ser negativo').max(100000).default(0),
});

const cloudinaryUrl = z.string().max(500).refine((value) => {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && ALLOWED_IMAGE_HOSTS.includes(u.hostname);
  } catch {
    return false;
  }
}, 'URL de imagem inválida (use https e um endereço permitido)');

export const imageWriteSchema = z.object({
  publicId: z.string().regex(/^[A-Za-z0-9/_-]{1,255}$/, 'public_id inválido'),
  url: cloudinaryUrl,
  altText: z.string().trim().min(1, 'O texto alternativo é obrigatório').max(160, 'Texto alternativo muito longo'),
  width: z.number().int().positive().max(20000).nullish(),
  height: z.number().int().positive().max(20000).nullish(),
  position: z.number().int().min(0).max(1000).default(0),
});
