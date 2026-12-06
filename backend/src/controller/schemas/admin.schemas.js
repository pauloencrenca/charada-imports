// Validação das entradas do painel. Os schemas de produto, tamanho e imagem já existiam no catálogo.
import { z } from 'zod';

export { productWriteSchema, variantWriteSchema, imageWriteSchema } from './catalog.schemas.js';

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('E-mail inválido').max(190),
  password: z.string().min(1, 'Informe a senha').max(200),
});

export const idParamsSchema = z.object({ id: z.coerce.number().int().positive() });

export const adminListQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});

export const variantUpdateSchema = z
  .object({
    stockQty: z.number().int().min(0, 'Estoque não pode ser negativo').max(100000).optional(),
    active: z.boolean().optional(),
    reason: z.string().trim().max(200).optional(),
  })
  .refine((d) => d.stockQty !== undefined || d.active !== undefined, { message: 'Nada para alterar' });

export const imageUpdateSchema = z.object({
  altText: z.string().trim().min(1, 'O texto alternativo é obrigatório').max(160).optional(),
  position: z.number().int().min(0).max(1000).optional(),
});

export const lookupCreateSchema = z.object({
  name: z.string().trim().min(2, 'Nome muito curto').max(80, 'Nome muito longo'),
});

export const lookupKindSchema = z.object({ kind: z.enum(['marcas', 'categorias']) });

export const auditQuerySchema = z.object({
  entity: z.string().max(60).optional(),
  entityId: z.string().max(64).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100),
});

export const ORDER_STATUSES = ['pending_payment', 'paid', 'canceled', 'expired', 'shipped', 'delivered', 'refunded'];

export const adminOrdersQuerySchema = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  q: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});

export const orderStatusUpdateSchema = z.object({
  status: z.enum(['shipped', 'delivered', 'canceled']),
  // Correios: 2 letras + 9 números + BR; outras transportadoras usam outros formatos, então só limita o tamanho.
  trackingCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{6,40}$/, 'Código de rastreio inválido').optional(),
  note: z.string().trim().max(200).optional(),
});
