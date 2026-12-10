import test from 'node:test';
import assert from 'node:assert/strict';
import { applyFreeShipping, pixDiscountCents } from '../src/app/checkout.app.js';

const opts = [{ id: 'sedex', priceCents: 4000 }, { id: 'pac', priceCents: 2000 }];

test('frete grátis: só a opção mais barata, só a partir de R$ 499', () => {
  assert.deepEqual(applyFreeShipping(opts, 49899), opts);
  assert.deepEqual(applyFreeShipping(opts, 49900), [{ id: 'sedex', priceCents: 4000 }, { id: 'pac', priceCents: 0, free: true }]);
  assert.deepEqual(applyFreeShipping([], 99999), []);
});

test('desconto no Pix: 5% dos produtos, arredondado ao centavo', () => {
  assert.equal(pixDiscountCents(15000), 750);
  assert.equal(pixDiscountCents(29990), 1500);
});
