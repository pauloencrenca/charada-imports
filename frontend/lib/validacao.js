// Validação e máscaras do formulário de compra. As regras são as mesmas da API
// (backend/src/domain/documento.domain.js e checkout.schemas.js): a API confere tudo de novo.

const limpar = (v) => String(v ?? '').replace(/[.\-/\s]/g, '').toUpperCase();

export function isValidCpf(value) {
  const cpf = limpar(value);
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  const digit = (len) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(cpf[i]) * (len + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return digit(9) === Number(cpf[9]) && digit(10) === Number(cpf[10]);
}

// CNPJ alfanumérico (Receita, 2026): 12 letras/números + 2 dígitos verificadores numéricos.
export function isValidCnpj(value) {
  const cnpj = limpar(value);
  if (!/^[0-9A-Z]{12}\d{2}$/.test(cnpj) || /^(\d)\1{13}$/.test(cnpj)) return false;
  const pesos = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const digit = (len) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += (cnpj.charCodeAt(i) - 48) * pesos[13 - len + i];
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };
  return digit(12) === Number(cnpj[12]) && digit(13) === Number(cnpj[13]);
}

// 'CPF', 'CNPJ' ou null. Até 11 caracteres é CPF e só aceita números.
export function validacaoCpfCnpj(value) {
  const doc = limpar(value);
  if (doc.length <= 11) return isValidCpf(doc) ? 'CPF' : null;
  return isValidCnpj(doc) ? 'CNPJ' : null;
}

const so = (re) => (v) => String(v ?? '').toUpperCase().replace(re, '');
const digitos = so(/\D/g);

// Máscaras: o cliente digita e o campo se formata sozinho, sem aceitar o que não pode.
export const mascaraCep = (v) => digitos(v).slice(0, 8).replace(/^(\d{5})(\d)/, '$1-$2');
export const mascaraCelular = (v) => digitos(v).slice(0, 11)
  .replace(/^(\d{2})(\d)/, '($1) $2').replace(/(\d)(\d{4})$/, '$1-$2');
export const mascaraNumero = (v) => {
  const s = String(v ?? '').toUpperCase();
  return /^S/.test(s) ? 'S/N' : s.replace(/[^\dA-Z]/g, '').replace(/^(\d{1,6})([A-Z]?).*$/, '$1$2').replace(/^[A-Z].*$/, '');
};
export function mascaraDocumento(v) {
  const s = so(/[^0-9A-Z]/g)(v).slice(0, 14);
  if (/^\d{0,11}$/.test(s)) return s.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
  return s.replace(/^(\w{2})(\w{3})(\w{3})(\w{4})(\w{0,2}).*$/, '$1.$2.$3/$4-$5').replace(/-$/, '');
}

const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');

// { campo: 'mensagem' } só com o que está errado.
export function validarCompra(f) {
  const e = {};
  if (!/^\d{5}-?\d{3}$/.test(f.cep.trim()) || /^(\d)\1{7}$/.test(digitos(f.cep))) e.cep = 'CEP com 8 números.';
  if (!/\S+\s+\S/.test(f.name.trim())) e.name = 'Informe nome e sobrenome.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = 'E-mail inválido.';
  if (!validacaoCpfCnpj(f.cpf)) {
    const doc = limpar(f.cpf);
    e.cpf = !doc ? 'Informe o CPF ou o CNPJ.'
      : doc.length <= 11 && /\D/.test(doc) ? 'CPF tem só números.'
      : doc.length <= 11 ? 'CPF inválido.' : 'CNPJ inválido.';
  }
  if (f.phone.trim() && !/^[1-9]{2}9?\d{8}$/.test(digitos(f.phone))) e.phone = 'Celular com DDD, só números. Ex.: (11) 90000-0000';
  if (!f.street.trim()) e.street = 'Informe a rua.';
  if (!/^(\d{1,6}[A-Z]?|S\/?N)$/i.test(f.number.trim())) e.number = 'Só números (ou S/N).';
  if (!f.district.trim()) e.district = 'Informe o bairro.';
  if (!f.city.trim()) e.city = 'Informe a cidade.';
  if (!UFS.includes(f.uf)) e.uf = 'Selecione a UF.';
  return e;
}
