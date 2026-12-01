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

export const getBanners = async () => (await api('/banners'))?.items ?? [];
export const getCategories = async () => (await api('/categories'))?.items ?? [];
export const getProduct = (slug) => api(`/products/${encodeURIComponent(slug)}`);
export const getProducts = (params) => api(`/products?${toQuery(params)}`);

export function toQuery(params) {
  return new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString();
}

export const brl = (cents) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);

// Links vindos do banco (banners): só caminhos internos ou https.
export const safeHref = (url) => (/^\/(?!\/)/.test(url) || /^https:\/\//.test(url) ? url : null);

// shortcut: igual ao padrão do checkout (card_max_installments = 3); ler de /api/checkout/config quando o checkout estiver na main
export const INSTALLMENTS = 3;

export const discountLabel = (p) => `−${Math.round((1 - p.salePriceCents / p.priceCents) * 100)}%`;

// Do perfil do Instagram da loja.
export const WHATSAPP_URL = 'https://wa.me/5511996591737';
export const WHATSAPP_LABEL = '(11) 9 9659-1737';
export const INSTAGRAM_URL = 'https://www.instagram.com/charadaimportss_/';
