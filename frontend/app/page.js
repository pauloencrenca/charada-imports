import Link from 'next/link';
import { getBanners, getBrands, getCategories, getProducts, safeHref } from '../lib/catalog';
import ProductGrid from '../components/ProductGrid';
import Benefits from '../components/Benefits';
import BannerCarousel from '../components/BannerCarousel';
import Marquee from '../components/Marquee';
import HowToBuy from '../components/HowToBuy';
import WhatsAppNotice from '../components/WhatsAppNotice';

export const dynamic = 'force-dynamic'; // a API não está disponível no build; dados ficam em cache por 60 s

export const metadata = { alternates: { canonical: '/' } };

export default async function Home() {
  let offline = false;
  const safe = (promise, fallback) => promise.catch(() => { offline = true; return fallback; });
  const [banners, brands, categories, featured, latest] = await Promise.all([
    safe(getBanners(), []),
    safe(getBrands(), []),
    safe(getCategories(), []),
    safe(getProducts({ destaque: 1, limit: 8 }), null),
    safe(getProducts({ limit: 16 }), null),
  ]);
  // "Acabou de chegar" não repete o que já está em "Destaques"; sem itens distintos, a seção some.
  const featuredSlugs = new Set(featured?.items.map((p) => p.slug));
  const newest = (latest?.items ?? []).filter((p) => !featuredSlugs.has(p.slug)).slice(0, 8);
  const hasProducts = featured?.items.length > 0 || latest?.items.length > 0;
  // Só dados simples vão para o carrossel (componente de navegador).
  const slides = banners.map((b) => ({ ...b, href: b.cta && safeHref(b.cta.url), cta: b.cta?.label }));

  return (
    <>
      <section className="abertura revelar">
        <p className="abertura-chamada">Charada Imports</p>
        <h1 className="abertura-titulo">Fonte dos <span>Tênis</span></h1>
        <p className="abertura-texto">Escolha o modelo e o tamanho, pague com Pix ou cartão e receba em casa. Enviamos para todo o Brasil pelos Correios.</p>
        <Link href="/produtos" className="botao botao-sinal">Ver todos os tênis</Link>
      </section>

      {slides.length > 0 && <BannerCarousel banners={slides} />}

      <Marquee />

      {offline ? (
        <WhatsAppNotice
          title="Catálogo indisponível no momento"
          text="Não conseguimos carregar os modelos agora. Enquanto isso, fale com a gente pelo WhatsApp."
        />
      ) : (
        <>
          {brands.length > 0 && (
            <section className="secao revelar">
              <h2 className="titulo-secao">Marcas</h2>
              <ul className="estilos">
                {brands.map((b, i) => (
                  <li key={b.slug}>
                    <Link href={`/marca/${b.slug}`} className={`estilo tom-${(i + 2) % 4}`}>
                      <span className="estilo-nome">{b.name}</span>
                      <span className="estilo-seta">Ver modelos →</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {categories.length > 0 && (
            <section className="secao revelar">
              <h2 className="titulo-secao">Compre por modelo</h2>
              <ul className="estilos">
                {categories.map((c, i) => (
                  <li key={c.slug}>
                    <Link href={`/categoria/${c.slug}`} className={`estilo tom-${i % 4}`}>
                      <span className="estilo-nome">{c.name}</span>
                      <span className="estilo-seta">Ver modelos →</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {featured?.items.length > 0 && (
            <section className="secao revelar">
              <h2 className="titulo-secao">Destaques</h2>
              <ProductGrid products={featured.items} />
            </section>
          )}

          {newest.length > 0 && (
            <section className="secao revelar">
              <div className="secao-titulo">
                <h2 className="titulo-secao">Acabou de chegar</h2>
                <Link href="/produtos" className="link-forte">Ver todos →</Link>
              </div>
              <ProductGrid products={newest} />
            </section>
          )}
          {!hasProducts && (
            <WhatsAppNotice
              title="Novos modelos chegando"
              text="Ainda estamos colocando os tênis no site. Pergunte pelo WhatsApp quais modelos e tamanhos estão disponíveis."
            />
          )}
        </>
      )}

      <section className="secao revelar">
        <h2 className="titulo-secao">Como comprar</h2>
        <HowToBuy />
      </section>

      <section className="secao revelar"><Benefits /></section>
    </>
  );
}
