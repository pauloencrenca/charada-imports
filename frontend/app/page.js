import Link from 'next/link';
import { getBanners, getCategories, getProducts, safeHref } from '../lib/catalog';
import ProductGrid from '../components/ProductGrid';

export const dynamic = 'force-dynamic'; // a API não está disponível no build; dados ficam em cache por 60 s

export const metadata = { alternates: { canonical: '/' } };

export default async function Home() {
  const [banners, categories, featured, latest] = await Promise.all([
    getBanners(),
    getCategories(),
    getProducts({ destaque: 1, limit: 8 }),
    getProducts({ limit: 8 }),
  ]);

  return (
    <>
      <h1 className="sr-only">Charada Imports: tênis importados</h1>
      {banners.length > 0 && (
        <section aria-label="Destaques da loja" className="banners">
          {banners.map((b, i) => {
            const href = b.cta && safeHref(b.cta.url);
            return (
              <article key={i} className={b.image ? 'banner banner-com-foto' : 'banner'}>
                {b.image && <img src={b.image.url} alt={b.image.alt} loading={i === 0 ? 'eager' : 'lazy'} />}
                <div className="banner-texto">
                  <h2>{b.title}</h2>
                  {b.subtitle && <p>{b.subtitle}</p>}
                  {href && <Link href={href} className="botao">{b.cta.label}</Link>}
                </div>
              </article>
            );
          })}
        </section>
      )}

      {categories.length > 0 && (
        <section className="secao">
          <h2>Categorias</h2>
          <ul className="categorias">
            {categories.map((c) => (
              <li key={c.slug}><Link href={`/categoria/${c.slug}`}>{c.name}</Link></li>
            ))}
          </ul>
        </section>
      )}

      {featured?.items.length > 0 && (
        <section className="secao">
          <h2>Destaques</h2>
          <ProductGrid products={featured.items} />
        </section>
      )}

      {latest?.items.length > 0 && (
        <section className="secao">
          <div className="secao-titulo">
            <h2>Novidades</h2>
            <Link href="/produtos">Ver todos →</Link>
          </div>
          <ProductGrid products={latest.items} />
        </section>
      )}
    </>
  );
}
