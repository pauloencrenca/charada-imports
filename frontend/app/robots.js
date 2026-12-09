import { SITE_URL, ALLOW_INDEXING } from '../lib/catalog';

export const dynamic = 'force-dynamic'; // lê ALLOW_INDEXING da hospedagem, não do build

// Páginas de uso pessoal (sacola, compra, pedido, conta) e o painel nunca entram no Google.
// Elas também têm noindex; o robots evita que o Google gaste visitas nelas.
const PRIVATE_PATHS = ['/admin', '/api/', '/busca', '/status', '/carrinho', '/finalizar-compra', '/pedido/', '/conta', '/entrar', '/favoritos'];

export default function robots() {
  if (!ALLOW_INDEXING) return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: { userAgent: '*', allow: '/', disallow: PRIVATE_PATHS },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
