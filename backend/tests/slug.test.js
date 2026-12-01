import test from 'node:test';
import assert from 'node:assert/strict';
import { slugify, generateUniqueSlug } from '../src/utils/slug.js';

test('slugify remove acentos e símbolos', () => {
  assert.equal(slugify('Tênis Air Máx 90!'), 'tenis-air-max-90');
  assert.equal(slugify('  --Olá, Mundo--  '), 'ola-mundo');
});

test('slugify respeita o tamanho máximo sem terminar em hífen', () => {
  const s = slugify('abc def ghi', 4);
  assert.equal(s, 'abc');
});

test('slugify de texto vazio devolve vazio', () => {
  assert.equal(slugify(''), '');
  assert.equal(slugify(null), '');
});

test('generateUniqueSlug usa a base quando está livre', async () => {
  assert.equal(await generateUniqueSlug('Air Max', async () => false), 'air-max');
});

test('generateUniqueSlug acrescenta sufixo e pula os já usados (inclusive excluídos)', async () => {
  const taken = new Set(['air-max', 'air-max-2']); // "air-max-2" pertence a um produto excluído logicamente
  assert.equal(await generateUniqueSlug('Air Max', async (s) => taken.has(s)), 'air-max-3');
});

test('generateUniqueSlug usa "item" quando o texto não gera slug', async () => {
  assert.equal(await generateUniqueSlug('!!!', async () => false), 'item');
});

test('generateUniqueSlug desiste após muitas tentativas', async () => {
  await assert.rejects(generateUniqueSlug('x', async () => true, { maxAttempts: 5 }));
});
