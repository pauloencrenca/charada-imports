import { z } from 'zod';
import { validacaoCpfCnpj, normalizeDocumento } from '../../domain/documento.domain.js';
import { isValidCepFormat, normalizeCep } from '../../domain/cep.domain.js';

export const MAX_QTY_PER_ITEM = 5;
const UFS = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];

// CEP: só números (o hífen é opcional). Letras ou outros símbolos são recusados.
export const cepSchema = z.string().refine(isValidCepFormat, 'CEP inválido: use 8 números').transform(normalizeCep);
export const cepParamsSchema = z.object({ cep: cepSchema });

export const itemsSchema = z
  .array(z.object({
    variantId: z.number().int().positive(),
    quantity: z.number().int().min(1).max(MAX_QTY_PER_ITEM, `Máximo de ${MAX_QTY_PER_ITEM} pares por tamanho`),
  }))
  .min(1, 'Carrinho vazio')
  .max(20, 'Carrinho com itens demais')
  .refine((items) => new Set(items.map((i) => i.variantId)).size === items.length, 'Tamanho repetido no carrinho');

export const cartQuoteSchema = z.object({ items: itemsSchema });
export const shippingQuoteSchema = z.object({ cep: cepSchema, items: itemsSchema });

const text = (max) => z.string().trim().min(1).max(max);

export const checkoutSchema = z.object({
  idempotencyKey: z.uuid(),
  items: itemsSchema,
  customer: z.object({
    name: text(120).refine((n) => n.split(/\s+/).length >= 2, 'Informe nome e sobrenome'),
    email: z.email().max(190).transform((e) => e.toLowerCase()),
    // CPF (até 11, só números) ou CNPJ (14, letras e números). Campo continua se chamando cpf na API.
    cpf: z.string().refine((v) => validacaoCpfCnpj(v) !== null, 'CPF ou CNPJ inválido').transform(normalizeDocumento),
    // Celular é opcional; se vier preenchido, só números (pontuação comum aceita) com DDD: 10 ou 11 dígitos.
    phone: z.string().trim()
      .refine((s) => /^[\d\s()+-]*$/.test(s), 'Celular deve ter só números')
      .transform((s) => s.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''))
      .pipe(z.string().regex(/^$|^[1-9]{2}9?\d{8}$/, 'Celular inválido: informe DDD e número'))
      .transform((s) => s || undefined)
      .optional(),
  }),
  address: z.object({
    recipientName: text(120),
    cep: cepSchema,
    street: text(160),
    number: z.string().trim().regex(/^(\d{1,6}[A-Za-z]?|S\/?N)$/i, 'Número inválido: use só números (ou S/N)'),
    complement: z.string().trim().max(80).optional(),
    district: text(80),
    city: text(80),
    uf: z.string().transform((s) => s.toUpperCase()).pipe(z.enum(UFS, 'UF inválida')),
  }),
  shippingServiceId: text(20),
  payment: z.discriminatedUnion('method', [
    z.object({ method: z.literal('pix') }),
    z.object({
      method: z.literal('card'),
      token: text(200), // gerado no navegador pelo SDK do Mercado Pago
      paymentMethodId: text(40), // bandeira (visa, master...)
      issuerId: z.union([z.string(), z.number()]).transform(String).optional(),
      installments: z.number().int().min(1).max(12),
    }),
  ]),
});

export const orderCodeParamsSchema = z.object({ code: z.string().regex(/^CH-[0-9A-Z]{8}$/, 'Código inválido') });
