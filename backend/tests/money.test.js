import test from 'node:test';
import assert from 'node:assert/strict';
import { formatBRL, centsToDecimalString, assertCents } from '../src/utils/money.js';

test('formatBRL formata centavos em reais', () => {
  assert.equal(formatBRL(12990).replace(/\s/g, ' '), 'R$ 129,90');
});

test('centsToDecimalString converte para decimal com 2 casas', () => {
  assert.equal(centsToDecimalString(12990), '129.90');
  assert.equal(centsToDecimalString(5), '0.05');
});

test('assertCents rejeita decimais e negativos', () => {
  assert.throws(() => assertCents(10.5), RangeError);
  assert.throws(() => assertCents(-1), RangeError);
});
