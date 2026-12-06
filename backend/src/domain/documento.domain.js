// Documento do cliente: CPF ou CNPJ, com ou sem pontuação.
//  * CPF: até 11 caracteres, SOMENTE números, com os 2 dígitos verificadores corretos.
//  * CNPJ: 14 caracteres. Os 12 primeiros podem ter letras e números (CNPJ alfanumérico da Receita, 2026);
//    os 2 últimos (verificadores) são sempre números. Cada caractere vale (código ASCII - 48): '0'..'9' = 0..9, 'A' = 17 ... 'Z' = 42.
// A mesma regra existe no banco em database/procedures/fn_validacao_cpf_cnpj.sql.

// Tira só a pontuação comum (. - / espaço) e põe em maiúsculas. Qualquer outro símbolo deixa o documento inválido.
export function normalizeDocumento(value) {
  return String(value ?? '').replace(/[.\-/\s]/g, '').toUpperCase();
}

export function isValidCpf(value) {
  const cpf = normalizeDocumento(value);
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false; // 111.111.111-11 passa no cálculo, mas é inválido
  const digit = (len) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(cpf[i]) * (len + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return digit(9) === Number(cpf[9]) && digit(10) === Number(cpf[10]);
}

export function isValidCnpj(value) {
  const cnpj = normalizeDocumento(value);
  if (!/^[0-9A-Z]{12}\d{2}$/.test(cnpj) || /^(\d)\1{13}$/.test(cnpj)) return false;
  const digit = (len) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += (cnpj.charCodeAt(i) - 48) * [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2][13 - len + i];
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };
  return digit(12) === Number(cnpj[12]) && digit(13) === Number(cnpj[13]);
}

// 'CPF', 'CNPJ' ou null (inválido). Até 11 caracteres é CPF e só aceita números.
export function validacaoCpfCnpj(value) {
  const doc = normalizeDocumento(value);
  if (doc.length <= 11) return isValidCpf(doc) ? 'CPF' : null;
  return isValidCnpj(doc) ? 'CNPJ' : null;
}

