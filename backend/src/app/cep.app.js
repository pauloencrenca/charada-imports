// Validação de CEP de entrega: o formato é conferido no controller; aqui, se o CEP existe de verdade.
import { AppError } from '../utils/AppError.js';
import { toAddress } from '../domain/cep.domain.js';
import { fetchCep } from '../domain/externalProxy/viaCep.proxy.js';

// Trocável nos testes (nenhuma API real é chamada).
export const cepProvider = { fetchCep };

export async function findAddressByCep(cep) {
  const found = await cepProvider.fetchCep(cep);
  if (!found) throw new AppError(404, 'CEP não encontrado', { code: 'cep_not_found' });
  return toAddress(cep, found);
}
