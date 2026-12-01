import Link from 'next/link';
import { getBanners, getCategories, getProducts, safeHref } from '../lib/catalog';
import ProductGrid from '../components/ProductGrid';
import Benefits from '../components/Benefits';
import Sneaker from '../components/Sneaker';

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
      <h1 className="sr-only">Charada Imports: tênis importados originais</h1>
      {banners.length > 0 && (
        <section aria-label="Destaques da loja" className="banners">
          {banners.map((b, i) => {
            const href = b.cta && safeHref(b.cta.url);
            return (
              <article key={i} className="banner">
                <div className="banner-texto">
                  <h2>{b.title}</h2>
                  {b.subtitle && <p>{b.subtitle}</p>}
                  {href && <Link href={href} className="botao botao-sinal">{b.cta.label}</Link>}
                </div>
                <div className="banner-arte">
                  {b.image ? (
                    <img src={b.image.url} alt={b.image.alt} loading={i === 0 ? 'eager' : 'lazy'} />
                  ) : (
                    <>
                      <span className="banner-interrogacao" aria-hidden="true">?</span>
                      <Sneaker className="banner-tenis" />
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}

      {categories.length > 0 && (
        <section className="secao">
          <h2 className="titulo-secao">Compre por estilo</h2>
          <ul className="estilos">
            {categories.map((c, i) => (
              <li key={c.slug}>
                <Link href={`/categoria/${c.slug}`} className={`estilo tom-${i % 4}`}>
                  <span className="estilo-nome">{c.name}</span>
                  <span>Ver modelos →</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {featured?.items.length > 0 && (
        <section className="secao">
          <h2 className="titulo-secao">Mais desejados</h2>
          <ProductGrid products={featured.items} />
        </section>
      )}

      <section className="secao"><Benefits /></section>

      {latest?.items.length > 0 && (
        <section className="secao">
          <div className="secao-titulo">
            <h2 className="titulo-secao">Acabou de chegar</h2>
            <Link href="/produtos" className="link-forte">Ver todos →</Link>
          </div>
          <ProductGrid products={latest.items} badge="Novo" />
        </section>
      )}
    </>
  );
}
