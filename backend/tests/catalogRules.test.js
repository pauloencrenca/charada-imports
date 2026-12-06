import test from 'node:test';
import assert from 'node:assert/strict';
import { isAvailable, isValidShoeSize, imageOrFallback, modelPhoto } from '../src/domain/catalog.domain.js';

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

test('imageOrFallback sem imagem usa a foto ilustrativa do modelo', () => {
  assert.deepEqual(imageOrFallback(null, 'Nike Shox TL — Branco'), { url: '/modelos/shox.jpg', alt: 'Nike Shox TL — Branco', isPlaceholder: true });
});

test('modelPhoto escolhe a foto pelo modelo e pela cor', () => {
  assert.equal(modelPhoto('Nike Air Max Plus (TN) Black'), '/modelos/tn-preto.jpg');
  assert.equal(modelPhoto('Nike Air Max Plus (TN) Azul/Preto'), '/modelos/tn-azul.jpg');
  assert.equal(modelPhoto('Nike Air Max Plus (TN) Preto/Dourado'), null); // foto toda preta não mostra o dourado
  assert.equal(modelPhoto('Nike Air Max Plus (TN) Branco/Azul'), null); // foto azul não mostra o branco
  assert.equal(modelPhoto('Nike Air Max Plus 3 (TN3) Preto/Vermelho'), '/modelos/tn3.jpg');
  assert.equal(modelPhoto('Nike Shox NZ Preto/Azul'), '/modelos/shox.jpg');
  assert.equal(modelPhoto('Nike Air Max Plus TN — Preto/Azul e Vermelho'), '/modelos/tn-colorido.jpg');
  assert.equal(modelPhoto('Nike Air Max Plus III (TN3) — Black Red'), '/modelos/tn3.jpg');
  assert.equal(modelPhoto('Nike TN3 Hyper Blue'), '/modelos/tn3.jpg');
  assert.equal(modelPhoto('Nike Zoom Vomero Premium Vermelho/Laranja'), '/modelos/vomero-laranja.jpg');
  assert.equal(modelPhoto('Nike Zoom Vomero Premium Branco'), '/modelos/vomero-branco.jpg');
  assert.equal(modelPhoto('Nike Air Max Plus Drift'), null);
  assert.equal(modelPhoto('Produto'), null);
});
