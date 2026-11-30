// Dinheiro SEMPRE em centavos (inteiros): 129,90 reais = 12990. Evita erros de arredondamento de decimais.
export function assertCents(value) {
  if (!Number.isSafeInteger(value) || value < 0) throw new RangeError('Valor em centavos inválido');
  return value;
}

// 12990 -> "R$ 129,90" (para exibir)
export function formatBRL(cents) {
  assertCents(cents);
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
}

// 12990 -> "129.90" (formato decimal que APIs de pagamento costumam usar; confirmaremos na doc do provedor)
export function centsToDecimalString(cents) {
  assertCents(cents);
  return (cents / 100).toFixed(2);
}
