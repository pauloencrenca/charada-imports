'use client';
// Sacola (no navegador). Guardamos só { variantId, quantity }: nome, preço, estoque e frete
// vêm sempre da API.
const KEY = 'charada_carrinho';
export const MAX_QTY = 5; // igual ao limite da API (MAX_QTY_PER_ITEM)
export const MAX_LINES = 20; // igual ao limite da API (itemsSchema)

export function readCart() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    const seen = new Set();
    return (Array.isArray(raw) ? raw : [])
      .filter((i) => Number.isInteger(i?.variantId) && i.variantId > 0 && Number.isInteger(i.quantity) && !seen.has(i.variantId) && seen.add(i.variantId))
      .slice(0, MAX_LINES)
      .map((i) => ({ variantId: i.variantId, quantity: Math.min(MAX_QTY, Math.max(1, i.quantity)) }));
  } catch {
    return [];
  }
}

export function writeCart(items) {
  try { localStorage.setItem(KEY, JSON.stringify(items.map(({ variantId, quantity }) => ({ variantId, quantity })))); } catch { /* navegador sem armazenamento */ }
  window.dispatchEvent(new Event('carrinho'));
}

// A sacola com mais `quantity` pares do tamanho, sem gravar: { items } ou { error }.
// Mesmo tamanho soma na mesma linha, nunca cria linha repetida.
export function cartWith(variantId, quantity) {
  const items = readCart();
  const found = items.find((i) => i.variantId === variantId);
  if (found) {
    if (found.quantity + quantity > MAX_QTY) return { error: `Você já tem ${found.quantity} deste tamanho na sacola. O máximo é ${MAX_QTY} pares por tamanho.` };
    return { items: items.map((i) => (i === found ? { ...i, quantity: i.quantity + quantity } : i)) };
  }
  if (items.length >= MAX_LINES) return { error: `A sacola aceita até ${MAX_LINES} itens diferentes.` };
  return { items: [...items, { variantId, quantity }] };
}

export const cartCount = (items) => items.reduce((s, i) => s + i.quantity, 0);

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error ?? 'Não foi possível concluir. Tente de novo.');
    this.status = status;
    this.code = body?.code;
    this.details = body?.details;
  }
}

// Chama a API pela mesma origem (/api/* é repassado ao Express pelo next.config).
export async function shopApi(path, body) {
  let res;
  try {
    res = await fetch(`/api${path}`, body === undefined ? { cache: 'no-store' } : {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, { error: 'Sem conexão com a loja. Confira sua internet e tente de novo.' });
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

export const toItems = (cart) => cart.map(({ variantId, quantity }) => ({ variantId, quantity }));
// Foto de cada produto da sacola (a cotação não traz imagem). Falhou: fica a silhueta.
export async function productImages(slugs) {
  const pairs = await Promise.all([...new Set(slugs)].map((slug) =>
    shopApi(`/catalog/products/${encodeURIComponent(slug)}`).then((p) => [slug, p.images?.[0] ?? null]).catch(() => [slug, null])));
  return Object.fromEntries(pairs);
}
export const sizeLabel = (size) => String(size).replace('.', ',');
export const brl = (cents) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
