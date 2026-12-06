import test from 'node:test';
import assert from 'node:assert/strict';
import { isAvailable, isValidShoeSize, imageOrFallback } from '../src/domain/catalog.domain.js';

test('disponível somente quando estoque - reservas > 0', () => {
  assert.equal(isAvailable(5, 2), true);
  assert.equal(isAvailable(2, 2), false);
  assert.equal(isAvailable(0, 0), false);
  assert.equal(isAvailable(3, 5), false);
  assert.equal(isAvailable('5', 1), false);
});

test('tamanho: inteiro e meio número válidos; outros não', () => {
  assert.equal(isValidShoeSize(40), true);
  assert.equal(isValidShoeSize(40.5), true);
  assert.equal(isValidShoeSize(40.3), false);
  assert.equal(isValidShoeSize(14.5), false);
  assert.equal(isValidShoeSize(55.5), false);
  assert.equal(isValidShoeSize(NaN), false);
  assert.equal(isValidShoeSize('40'), false);
});

test('imageOrFallback usa a imagem com seu alt', () => {
  const r = imageOrFallback({ url: 'https://x/y.jpg', alt_text: 'Vista lateral' }, 'Produto');
  assert.deepEqual(r, { url: 'https://x/y.jpg', alt: 'Vista lateral', isPlaceholder: false });
});

test('imageOrFallback sem imagem indica substituta e alt com o nome do produto', () => {
  assert.deepEqual(imageOrFallback(null, 'Produto'), { url: null, alt: 'Produto', isPlaceholder: true });
});

test('imageOrFallback com alt vazio usa o nome do produto', () => {
  assert.equal(imageOrFallback({ url: 'https://x/y.jpg', alt_text: '' }, 'Produto').alt, 'Produto');
});
