// Consulta de CEP no ViaCEP (gratuito, sem chave). Doc: https://viacep.com.br
// Devolve o JSON do ViaCEP ou null quando o CEP não existe. Falha de rede vira 503 (não culpa o cliente).
import { AppError } from '../../utils/AppError.js';

export async function fetchCep(cep) {
  let res;
  try {
    res = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal: AbortSignal.timeout(5_000) });
  } catch {
    throw new AppError(503, 'Consulta de CEP indisponível no momento', { code: 'cep_unavailable' });
  }
  if (res.status === 400) return null; // formato que o ViaCEP não aceita
  if (!res.ok) throw new AppError(503, 'Consulta de CEP indisponível no momento', { code: 'cep_unavailable' });
  const body = await res.json();
  return body?.erro ? null : body;
}
