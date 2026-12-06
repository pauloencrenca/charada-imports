import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidCpf, isValidCnpj, normalizeDocumento, validacaoCpfCnpj } from '../src/domain/documento.domain.js';

test('CPF válido com e sem pontuação', () => {
  assert.equal(isValidCpf('529.982.247-25'), true);
  assert.equal(isValidCpf('52998224725'), true);
  assert.equal(normalizeDocumento('529.982.247-25'), '52998224725');
});

test('CPF inválido: dígito errado, repetido, tamanho errado, vazio, letra', () => {
  for (const v of ['529.982.247-24', '111.111.111-11', '1234567890', '', null, '5299822472a']) {
    assert.equal(isValidCpf(v), false, String(v));
  }
});

test('CNPJ numérico e alfanumérico (exemplo oficial da Receita: 12.ABC.345/01DE-35)', () => {
  assert.equal(isValidCnpj('11.222.333/0001-81'), true);
  assert.equal(isValidCnpj('12.ABC.345/01DE-35'), true);
  assert.equal(isValidCnpj('12abc34501de35'), true); // minúsculas viram maiúsculas
  for (const v of ['11.222.333/0001-82', '12ABC34501DE36', '00000000000000', '12ABC34501DEA5', '12ABC345#1DE35']) {
    assert.equal(isValidCnpj(v), false, v);
  }
});

test('validacaoCpfCnpj: até 11 é CPF só com números; 14 é CNPJ', () => {
  assert.equal(validacaoCpfCnpj('529.982.247-25'), 'CPF');
  assert.equal(validacaoCpfCnpj('12.ABC.345/01DE-35'), 'CNPJ');
  assert.equal(validacaoCpfCnpj('5299822472A'), null); // CPF com letra
  assert.equal(validacaoCpfCnpj('123456789012'), null); // nem CPF nem CNPJ
  assert.equal(validacaoCpfCnpj(''), null);
});
