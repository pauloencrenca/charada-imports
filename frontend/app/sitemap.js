import { SITE_URL, getBrands, getCategories, getProducts } from '../lib/catalog';

export const dynamic = 'force-dynamic'; // a API não está disponível no build

export default async function sitemap() {
  const urls = [{ url: SITE_URL }, { url: `${SITE_URL}/produtos` }, { url: `${SITE_URL}/privacidade` }];
  for (const c of await getCategories()) urls.push({ url: `${SITE_URL}/categoria/${c.slug}` });
  for (const b of await getBrands()) urls.push({ url: `${SITE_URL}/marca/${b.slug}` });
  // shortcut: percorre todas as páginas da API (48 por vez); trocar por um endpoint próprio se passar de alguns milhares de produtos
  for (let page = 1, totalPages = 1; page <= totalPages; page++) {
    const data = await getProducts({ page, limit: 48, ordem: 'nome' });
    if (!data) break;
    totalPages = data.totalPages;
    for (const p of data.items) urls.push({ url: `${SITE_URL}/produto/${p.slug}` });
  }
  return urls;
}
