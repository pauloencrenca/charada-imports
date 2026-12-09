import Link from 'next/link';
import { getBanners, getBrands, getCategories, getProducts, getMaxInstallments, safeHref } from '../lib/catalog';
import TrustBar from '../components/TrustBar';
import ProductGrid from '../components/ProductGrid';
import BannerCarousel from '../components/BannerCarousel';
import HowToBuy from '../components/HowToBuy';
import FamilyShowcase from '../components/FamilyShowcase';
import WhatsAppNotice from '../components/WhatsAppNotice';
import TileImages from '../components/TileImages';
import JsonLd from '../components/JsonLd';
import Ticker from '../components/Ticker';
import { SITE_URL, INSTAGRAM_URL } from '../lib/catalog';

export const dynamic = 'force-dynamic'; // a API não está disponível no build; dados ficam em cache por 60 s

export const metadata = {
  title: { absolute: 'Charada Imports | Tênis importados com envio para todo o Brasil' },
  alternates: { canonical: '/' },
  openGraph: { url: '/' },
};

// Quem é a loja (Organization) e o site (WebSite): só dados reais, sem avaliações.
const lojaJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Organization', '@id': `${SITE_URL}/#loja`, name: 'Charada Imports', url: SITE_URL, sameAs: [INSTAGRAM_URL] },
    { '@type': 'WebSite', '@id': `${SITE_URL}/#site`, name: 'Charada Imports', url: SITE_URL, inLanguage: 'pt-BR', publisher: { '@id': `${SITE_URL}/#loja` } },
  ],
};

export default async function Home() {
  let offline = false;
  const safe = (promise, fallback) => promise.catch(() => { offline = true; return fallback; });
  const [banners, brands, categories, featured, latest, installments] = await Promise.all([
    safe(getBanners(), []),
    safe(getBrands(), []),
    safe(getCategories(), []),
    safe(getProducts({ destaque: 1, limit: 8 }), null),
    safe(getProducts({ limit: 16 }), null),
    getMaxInstallments(),
  ]);
  // Fotos de cada marca e de cada família para os blocos que se revezam (uma por tênis, sem repetir).
  const all = brands.length || categories.length ? await getProducts({ limit: 48 }).catch(() => null) : null;
  const photos = {};
  for (const p of all?.items ?? []) {
    if (!p.image?.url) continue;
    for (const key of [`m:${p.brand.slug}`, `c:${p.category.slug}`]) {
      photos[key] ??= [];
      if (!photos[key].includes(p.image.url) && photos[key].length < 8) photos[key].push(p.image.url);
    }
  }
  // "Acabou de chegar" não repete o que já está em "Destaques"; sem itens distintos, a seção some.
  const featuredSlugs = new Set(featured?.items.map((p) => p.slug));
  const newest = (latest?.items ?? []).filter((p) => !featuredSlugs.has(p.slug)).slice(0, 8);
  // Vitrine alternando: a linha TN (TN, TN3...) quando houver duas ou mais; senão, as primeiras famílias.
  const tn = categories.filter((c) => /\bTN\d*\b/i.test(c.name));
  const picked = tn.length > 1 ? tn : categories.slice(0, 4);
  const showcase = picked.length > 1
    ? (await Promise.all(picked.map((c) => getProducts({ categoria: c.slug, limit: 4 }).then((r) => ({ ...c, products: r?.items ?? [] }), () => ({ ...c, products: [] })))))
        .filter((f) => f.products.length > 0)
    : [];
  // Ofertas: os que estão com preço promocional, maior desconto primeiro (sem filtro na API, sai das 48 já carregadas).
  const deals = (all?.items ?? []).filter((p) => p.available && p.salePriceCents)
    .sort((a, b) => a.salePriceCents / a.priceCents - b.salePriceCents / b.priceCents).slice(0, 8);
  const tnHref = tn.length ? `/categoria/${tn[0].slug}` : '/produtos';
  const hasProducts = featured?.items.length > 0 || latest?.items.length > 0;
  // Só dados simples vão para o carrossel (componente de navegador).
  const slides = banners.map((b) => ({ ...b, href: b.cta && safeHref(b.cta.url), cta: b.cta?.label }));

  return (
    <>
      <JsonLd data={lojaJsonLd} />
      <section className="abertura">
        <div className="abertura-texto-col">
          <p className="abertura-chamada"><span aria-hidden="true" />Charada Imports · Decifre o seu próximo par</p>
          <h1 className="abertura-titulo">Pise <span>diferente.</span></h1>
          <p className="abertura-texto">Escolha o modelo e o tamanho, pague com Pix ou cartão e receba em casa. Enviamos para todo o Brasil pelos Correios.</p>
          <div className="abertura-acoes">
            <Link href="/produtos" className="botao botao-sinal">Ver o catálogo <span aria-hidden="true">↗</span></Link>
            <Link href="/produtos?ordem=menor-preco" className="botao botao-contorno">Menor preço</Link>
          </div>
          <dl className="abertura-numeros">
            <div><dt>Pix</dt><dd>ou cartão</dd></div>
            <div><dt>{installments > 1 ? `${installments}x` : 'Cartão'}</dt><dd>{installments > 1 ? 'no cartão' : 'de crédito'}</dd></div>
            <div><dt>Brasil</dt><dd>envio pelos Correios</dd></div>
          </dl>
        </div>
        {/* Palco do TN: tênis recortado flutuando sobre um brilho lime (foto ilustrativa, ver /modelos/CREDITOS.txt) */}
        <Link href={tnHref} className="palco" aria-label="Ver a linha Air Max Plus TN">
          <span className="palco-sigla" aria-hidden="true">?</span>
          <span className="palco-brilho" aria-hidden="true" />
          <img src="/modelos/tn-preto-recorte.png" alt="" width="586" height="288" className="palco-tenis" fetchPriority="high" />
          <span className="palco-sombra" aria-hidden="true" />
          <span className="palco-legenda"><span>Air Max Plus TN</span><span className="abertura-legenda-cta">Ver a linha ↗</span></span>
        </Link>
      </section>
      {categories.length > 0 && <Ticker className="faixa-modelos" items={categories.map((c) => c.name)} />}

      <TrustBar installments={installments} />

      {slides.length > 0 && <BannerCarousel banners={slides} />}

      {offline ? (
        <WhatsAppNotice
          title="Catálogo indisponível no momento"
          text="Não conseguimos carregar os modelos agora. Enquanto isso, fale com a gente pelo WhatsApp."
        />
      ) : (
        <>
          {showcase.length > 1 && <FamilyShowcase title={tn.length > 1 ? 'Linha TN' : 'Em alta por família'} families={showcase} />}

          {brands.length > 0 && (
            <section className="secao revelar">
              <h2 className="titulo-secao">Marcas</h2>
              <ul className="estilos">
                {brands.map((b, i) => (
                  <li key={b.slug}>
                    <Link href={`/marca/${b.slug}`} className={`estilo tom-${(i + 2) % 4}`}>
                      <TileImages urls={photos[`m:${b.slug}`] ?? []} offset={i} />
                      <span className="estilo-nome">{b.name}</span>
                      <span className="estilo-seta">Ver modelos <span aria-hidden="true">→</span></span>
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
                      <TileImages urls={photos[`c:${c.slug}`] ?? []} offset={i + 1} />
                      <span className="estilo-nome">{c.name}</span>
                      <span className="estilo-seta">Ver modelos <span aria-hidden="true">→</span></span>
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

          {deals.length > 1 && (
            <section className="secao revelar">
              <div className="secao-titulo">
                <h2 className="titulo-secao">Ofertas</h2>
                <Link href="/produtos?ordem=menor-preco" className="link-forte link-seta">Menor preço <span aria-hidden="true">→</span></Link>
              </div>
              <ProductGrid products={deals} />
            </section>
          )}

          {newest.length > 0 && (
            <section className="secao revelar">
              <div className="secao-titulo">
                <h2 className="titulo-secao">Acabou de chegar</h2>
                <Link href="/produtos" className="link-forte link-seta">Ver todos <span aria-hidden="true">→</span></Link>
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
    </>
  );
}
