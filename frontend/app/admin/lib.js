// Auxiliares do painel (rodam no navegador). A API fica na mesma origem (/api é repassado ao Express).

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error ?? `Erro ${status}`);
    this.status = status;
    this.details = body?.details;
  }
}

// fetch com JSON e cookie de sessão. 401 fora da tela de login leva para o login.
export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api/admin${path}`, {
    method,
    credentials: 'same-origin',
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (res.status === 401 && !path.startsWith('/auth/login')) {
    window.location.href = `/admin/login?voltar=${encodeURIComponent(window.location.pathname)}`;
  }
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

// Mensagem legível de um erro da API (inclui os campos inválidos).
export function errorText(err) {
  if (!(err instanceof ApiError)) return 'Não foi possível falar com o servidor. Tente de novo.';
  const fields = (err.details ?? []).map((d) => d.message).filter(Boolean);
  return fields.length ? `${err.message}: ${fields.join('; ')}` : err.message;
}

// "129,90" ou "129.90" ou "1.299,90" -> 12990. Vazio -> null. Inválido -> NaN.
export function reaisToCents(text) {
  const s = String(text ?? '').trim().replace(/\s|R\$/g, '');
  if (!s) return null;
  const normalized = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return NaN;
  return Math.round(Number(normalized) * 100);
}

export const centsToReais = (cents) => (cents == null ? '' : (cents / 100).toFixed(2).replace('.', ','));

export const formatBRL = (cents) =>
  cents == null ? '—' : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);

export const formatDateTime = (value) =>
  value ? new Date(value).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '—';

// Date ISO (UTC) -> valor de <input type="datetime-local"> no horário local, e o caminho de volta.
export function toLocalInput(value) {
  if (!value) return '';
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
export const fromLocalInput = (value) => (value ? new Date(value).toISOString() : null);

export const STATUS_LABEL = { draft: 'Rascunho', active: 'À venda', inactive: 'Inativo' };

export const ORDER_STATUS_LABEL = {
  pending_payment: 'Aguardando pagamento', paid: 'Pago · enviar', shipped: 'Enviado', delivered: 'Entregue',
  canceled: 'Cancelado', expired: 'Expirado', refunded: 'Reembolsado',
};
