import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidCpf, normalizeCpf } from '../src/utils/cpf.js';

test('CPF válido com e sem pontuação', () => {
  assert.equal(isValidCpf('529.982.247-25'), true);
  assert.equal(isValidCpf('52998224725'), true);
  assert.equal(normalizeCpf('529.982.247-25'), '52998224725');
});

test('CPF inválido: dígito errado, repetido, tamanho errado, vazio', () => {
  for (const v of ['529.982.247-24', '111.111.111-11', '1234567890', '', null, '5299822472a']) {
    assert.equal(isValidCpf(v), false, String(v));
  }
});
