import { SITE_URL, ALLOW_INDEXING } from '../lib/catalog';

export const dynamic = 'force-dynamic'; // lê ALLOW_INDEXING da hospedagem, não do build

export default function robots() {
  if (!ALLOW_INDEXING) return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/busca', '/status', '/admin'] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
