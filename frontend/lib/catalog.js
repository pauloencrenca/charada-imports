// Acesso à API de catálogo. Roda só no servidor (componentes de servidor do Next.js).
const API_URL = process.env.API_URL ?? 'http://localhost:3001';
export const SITE_URL = process.env.SITE_URL ?? 'http://localhost:3000';
// Indexação pelo Google só quando a loja estiver no ar: ALLOW_INDEXING=true na hospedagem.
export const ALLOW_INDEXING = process.env.ALLOW_INDEXING === 'true';

export const SORTS = [
  ['recentes', 'Mais recentes'],
  ['menor-preco', 'Menor preço'],
  ['maior-preco', 'Maior preço'],
  ['nome', 'Nome (A-Z)'],
];

// null = não encontrado ou parâmetro recusado pela API (a página mostra 404).
async function api(path) {
  const res = await fetch(`${API_URL}/api/catalog${path}`, { next: { revalidate: 60 } });
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new Error(`API do catálogo respondeu ${res.status} em ${path}`);
  return res.json();
}

// Itens de demonstração ("[DEMO] ...") nunca aparecem nas páginas públicas, em nenhum ambiente.
const isDemo = (name) => typeof name === 'string' && name.trimStart().startsWith('[DEMO]');
const isDemoProduct = (p) => isDemo(p.name) || isDemo(p.brand?.name) || isDemo(p.category?.name);

export const getBanners = async () => ((await api('/banners'))?.items ?? []).filter((b) => !isDemo(b.title));
// Com `brand` (slug): só as famílias (categorias) que têm produto dessa marca.
export const getCategories = async (brand) =>
  ((await api(`/categories${brand ? `?marca=${encodeURIComponent(brand)}` : ''}`))?.items ?? []).filter((c) => !isDemo(c.name));
export const getBrands = async () => ((await api('/brands'))?.items ?? []).filter((b) => !isDemo(b.name));
export const getProduct = async (slug) => {
  const p = await api(`/products/${encodeURIComponent(slug)}`);
  return p && !isDemoProduct(p) ? p : null;
};
export async function getProducts(params) {
  const data = await api(`/products?${toQuery(params)}`);
  if (!data) return null;
  const items = data.items.filter((p) => !isDemoProduct(p));
  // shortcut: o total só desconta os [DEMO] desta página; some sozinho quando não houver mais dados de demonstração no banco
  const total = data.total - (data.items.length - items.length);
  return { ...data, items, total, totalPages: Math.ceil(total / data.limit) };
}

export function toQuery(params) {
  return new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString();
}

export const brl = (cents) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);

// Links vindos do banco (banners): só caminhos internos ou https.
export const safeHref = (url) => (/^\/(?!\/)/.test(url) || /^https:\/\//.test(url) ? url : null);

export const discountLabel = (p) => `−${Math.round((1 - p.salePriceCents / p.priceCents) * 100)}%`;

export const INSTAGRAM_URL = 'https://www.instagram.com/charadaimportss_/';

// Parcelas aceitas no cartão (configuração da loja). Falhou: a linha de parcelas só não aparece.
export async function getMaxInstallments() {
  try {
    const res = await fetch(`${API_URL}/api/checkout/config`, { next: { revalidate: 60 } });
    return res.ok ? (await res.json()).maxInstallments ?? null : null;
  } catch {
    return null;
  }
}
