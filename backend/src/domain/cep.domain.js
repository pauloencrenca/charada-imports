// CEP: 8 números, com ou sem hífen. 00000-000 e repetidos não existem.
export const normalizeCep = (value) => String(value ?? '').replace(/\D/g, '');
export const isValidCepFormat = (value) => /^\d{5}-?\d{3}$/.test(String(value ?? '').trim()) && !/^(\d)\1{7}$/.test(normalizeCep(value));

// Resposta do ViaCEP -> endereço do formulário.
export const toAddress = (cep, v) => ({ cep, street: v.logradouro || '', district: v.bairro || '', city: v.localidade || '', uf: v.uf || '' });
