import test from 'node:test';
import assert from 'node:assert/strict';
import { listQuerySchema, productWriteSchema, variantWriteSchema, imageWriteSchema, slugParamsSchema } from '../src/controller/schemas/catalog.schemas.js';

const parseList = (q) => listQuerySchema.safeParse(q);

test('listagem: padrões quando nada é informado', () => {
  const r = parseList({});
  assert.equal(r.success, true);
  assert.deepEqual(r.data, { page: 1, limit: 24, order: 'recentes', featured: false,
    category: undefined, brand: undefined, size: undefined, minPriceCents: undefined, maxPriceCents: undefined, search: undefined });
});

test('listagem: converte tipos, vírgula decimal e reais para centavos', () => {
  const r = parseList({ page: '2', limit: '12', tamanho: '40,5', precoMin: '200', precoMax: '900', destaque: '1', ordem: 'menor-preco', q: ' air ' });
  assert.equal(r.success, true);
  assert.equal(r.data.size, 40.5);
  assert.equal(r.data.minPriceCents, 20000);
  assert.equal(r.data.maxPriceCents, 90000);
  assert.equal(r.data.featured, true);
  assert.equal(r.data.search, 'air');
});

test('listagem: rejeita limite acima do máximo, ordenação fora da lista e tamanho inválido', () => {
  assert.equal(parseList({ limit: '100' }).success, false);
  assert.equal(parseList({ ordem: 'preco; DROP TABLE' }).success, false);
  assert.equal(parseList({ tamanho: '40.3' }).success, false);
  assert.equal(parseList({ page: '0' }).success, false);
  assert.equal(parseList({ q: 'a' }).success, false);
});

test('listagem: precoMin maior que precoMax é rejeitado', () => {
  assert.equal(parseList({ precoMin: '900', precoMax: '200' }).success, false);
});

test('slug da URL: rejeita caracteres perigosos', () => {
  assert.equal(slugParamsSchema.safeParse({ slug: 'air-max-90' }).success, true);
  assert.equal(slugParamsSchema.safeParse({ slug: '../etc/passwd' }).success, false);
  assert.equal(slugParamsSchema.safeParse({ slug: 'Air Max' }).success, false);
});

const validProduct = { name: 'Produto X', brandId: 1, categoryId: 1, priceCents: 10000 };

test('produto: aceita dados válidos e aplica padrões', () => {
  const r = productWriteSchema.safeParse(validProduct);
  assert.equal(r.success, true);
  assert.equal(r.data.status, 'draft');
  assert.equal(r.data.isFeatured, false);
});

test('produto: rejeita preço zero, promoção >= preço e datas invertidas', () => {
  assert.equal(productWriteSchema.safeParse({ ...validProduct, priceCents: 0 }).success, false);
  assert.equal(productWriteSchema.safeParse({ ...validProduct, promoPriceCents: 10000 }).success, false);
  assert.equal(productWriteSchema.safeParse({ ...validProduct, promoPriceCents: 9000 }).success, true);
  assert.equal(productWriteSchema.safeParse({ ...validProduct, promoStartsAt: '2026-12-10T00:00:00Z', promoEndsAt: '2026-12-01T00:00:00Z' }).success, false);
});

test('variante: tamanho 40,5 vale; 40,3 e estoque negativo não', () => {
  assert.equal(variantWriteSchema.safeParse({ size: 40.5, stockQty: 3 }).success, true);
  assert.equal(variantWriteSchema.safeParse({ size: 40.3 }).success, false);
  assert.equal(variantWriteSchema.safeParse({ size: 40, stockQty: -1 }).success, false);
});

const validImage = { publicId: 'charada/produto-1', url: 'https://res.cloudinary.com/demo/image/upload/v1/a.jpg', altText: 'Vista lateral' };

test('imagem: exige https, host permitido e texto alternativo', () => {
  assert.equal(imageWriteSchema.safeParse(validImage).success, true);
  assert.equal(imageWriteSchema.safeParse({ ...validImage, url: 'http://res.cloudinary.com/a.jpg' }).success, false);
  assert.equal(imageWriteSchema.safeParse({ ...validImage, url: 'https://evil.example.com/a.jpg' }).success, false);
  assert.equal(imageWriteSchema.safeParse({ ...validImage, altText: '   ' }).success, false);
  assert.equal(imageWriteSchema.safeParse({ ...validImage, altText: undefined }).success, false);
});
