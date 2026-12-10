import Link from 'next/link';
import { getBanners, getBrands, getCategories, getProducts, getMaxInstallments, safeHref } from '../lib/catalog';
import TrustBar from '../components/TrustBar';
import ProductGrid from '../components/ProductGrid';
import BannerCarousel from '../components/BannerCarousel';
import WhatsAppNotice from '../components/WhatsAppNotice';
import TileImages from '../components/TileImages';
import JsonLd from '../components/JsonLd';
import Ticker from '../components/Ticker';
import SectionHead from '../components/SectionHead';
import { imageUrl } from '../lib/imagem';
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

// Perguntas da home: só o que a loja de fato faz (o detalhe fica na Central de ajuda).
const faq = (installments) => [
  ['Como funciona o pagamento?', `Pix com 5% de desconto ou cartão de crédito${installments > 1 ? ` em até ${installments}x sem juros` : ''}, processados pelo Mercado Pago. Os dados do cartão vão direto para o Mercado Pago e nunca passam pela loja.`],
  ['Qual o prazo de entrega?', 'Postamos em até 24h úteis depois do pagamento, pelos Correios, para todo o Brasil. Acima de R$ 499 em produtos o frete mais barato é grátis. O prazo aparece na página do produto e na finalização da compra, já para o seu CEP.'],
  ['Posso trocar ou devolver?', 'Pode. A primeira troca de numeração é por nossa conta, e você tem 7 dias corridos depois de receber para desistir da compra (Código de Defesa do Consumidor). O tênis volta sem uso, na caixa original; chame no WhatsApp com o código do pedido.'],
  ['Vem com nota fiscal?', 'Sim. Todo pedido sai com nota fiscal e garantia.'],
  ['Como escolho meu número?', 'Meça o pé do calcanhar até a ponta do dedo maior e compare com a tabela de medidas da Central de ajuda. Ficou entre dois números? Escolha o maior.'],
  ['Preciso criar conta para comprar?', 'Não. Dá para comprar como visitante; com a conta você acompanha seus pedidos num lugar só.'],
];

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
  // Fotos de cada família para os blocos que se revezam (uma por tênis, sem repetir).
  const all = categories.length ? await getProducts({ limit: 48 }).catch(() => null) : null;
  const photos = {};
  for (const p of all?.items ?? []) {
    if (!p.image?.url) continue;
    photos[p.category.slug] ??= [];
    if (!photos[p.category.slug].includes(p.image.url) && photos[p.category.slug].length < 8) photos[p.category.slug].push(p.image.url);
  }
  // "Novidades" não repete o que já está em "Destaques"; sem itens distintos, a seção some.
  const featuredSlugs = new Set(featured?.items.map((p) => p.slug));
  const newest = (latest?.items ?? []).filter((p) => !featuredSlugs.has(p.slug)).slice(0, 8);
  const drops = featured?.items.length ? featured.items : (latest?.items ?? []).slice(0, 4);
  // Ofertas: os que estão com preço promocional, maior desconto primeiro (sem filtro na API, sai das 48 já carregadas).
  const deals = (all?.items ?? []).filter((p) => p.available && p.salePriceCents)
    .sort((a, b) => a.salePriceCents / a.priceCents - b.salePriceCents / b.priceCents).slice(0, 6);
  const find = (re) => categories.find((c) => re.test(c.name));
  const tnCat = find(/\bTN\b/i) ?? find(/\bTN\d*\b/i);
  const vomeroCat = find(/vomero/i);
  const tnHref = tnCat ? `/categoria/${tnCat.slug}` : '/produtos';
  // Campanhas: só aparecem as linhas que existem no catálogo.
  const campaigns = [
    tnCat && { label: 'Linha TN', title: 'A silhueta que virou assinatura', copy: 'Air Max Plus TN e TN3, as bolhas e as ondas que todo mundo reconhece.', img: '/modelos/tn-azul.jpg', href: tnHref },
    vomeroCat && { label: 'Corrida urbana', title: 'Vomero para o dia inteiro', copy: 'Amortecimento macio para correr e para viver a cidade.', img: '/modelos/vomero-laranja.jpg', href: `/categoria/${vomeroCat.slug}` },
  ].filter(Boolean);
  // Fotos da vitrine para o bloco do Instagram (fotos reais primeiro).
  const shots = [...new Set((all?.items ?? []).filter((p) => p.image?.url).sort((a, b) => a.image.isPlaceholder - b.image.isPlaceholder).map((p) => p.image.url))].slice(0, 4);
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
            <Link href={tnHref} className="botao botao-contorno">Linha TN</Link>
          </div>
          <dl className="abertura-numeros">
            <div><dt>5% off</dt><dd>no Pix</dd></div>
            <div><dt>{installments > 1 ? `${installments}x` : 'Cartão'}</dt><dd>{installments > 1 ? 'sem juros' : 'de crédito'}</dd></div>
            <div><dt>Frete grátis</dt><dd>acima de R$ 499</dd></div>
          </dl>
        </div>
        {/* Palco do TN: tênis recortado flutuando sobre um brilho (foto ilustrativa, ver /modelos/CREDITOS.txt) */}
        <Link href={tnHref} className="palco" aria-label="Ver a linha Air Max Plus TN">
          <span className="palco-sigla" aria-hidden="true">?</span>
          <span className="palco-brilho" aria-hidden="true" />
          <img src="/modelos/tn-preto-recorte.png" alt="" width="581" height="282" className="palco-tenis" fetchPriority="high" />
          <span className="palco-sombra" aria-hidden="true" />
          <span className="palco-legenda"><span>Air Max Plus TN</span><span className="abertura-legenda-cta">Ver a linha ↗</span></span>
        </Link>
      </section>
      {categories.length > 0 && <Ticker className="faixa-modelos" items={categories.map((c) => c.name)} />}

      {offline ? (
        <WhatsAppNotice
          title="Catálogo indisponível no momento"
          text="Não conseguimos carregar os modelos agora. Enquanto isso, fale com a gente pelo WhatsApp."
        />
      ) : !hasProducts ? (
        <WhatsAppNotice
          title="Novos pares chegando"
          text="Ainda estamos colocando os tênis no site. Pergunte pelo WhatsApp quais modelos e tamanhos estão disponíveis."
        />
      ) : (
        <>
          <section className="secao">
            <SectionHead label="Em destaque" title="Drop da semana" description="Os pares que a Charada escolheu para abrir a vitrine." cta={{ href: '/produtos', label: 'Ver tudo' }} />
            <ProductGrid products={drops} />
          </section>

          {slides.length > 0 && <div className="secao"><BannerCarousel banners={slides} /></div>}

          {campaigns.length > 0 && (
            <section className="campanhas secao" aria-label="Campanhas">
              {campaigns.map((c) => (
                <Link key={c.label} href={c.href} className="campanha">
                  <img src={c.img} alt="" loading="lazy" decoding="async" />
                  <span className="campanha-texto">
                    <span className="campanha-rotulo">{c.label}</span>
                    <strong>{c.title}</strong>
                    <span className="campanha-copy">{c.copy}</span>
                  </span>
                  <span className="campanha-ver">Ver ↗</span>
                </Link>
              ))}
            </section>
          )}

          {categories.length > 0 && (
            <section className="secao">
              <SectionHead label="Compre por modelo" title="Escolha a linha" aside="Cada família tem caimento e amortecimento próprios. Comece pela que combina com o seu pé." />
              <ul className="linhas">
                {categories.map((c, i) => (
                  <li key={c.slug}>
                    <Link href={`/categoria/${c.slug}`} className="linha">
                      <TileImages urls={photos[c.slug] ?? []} offset={i} />
                      <span className="linha-nome">{c.name}</span>
                      <span className="linha-ver">Ver</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {brands.length > 0 && (
            <nav className="marcas-faixa" aria-label="Marcas">
              <span className="marcas-rotulo">Marcas</span>
              {brands.map((b) => <Link key={b.slug} href={`/marca/${b.slug}`}>{b.name}</Link>)}
              <Link href="/produtos" className="marcas-todas">Catálogo completo</Link>
            </nav>
          )}

          {newest.length > 0 && (
            <section className="secao">
              <SectionHead label="Novidades" title="Chegou na Charada" description="Os últimos pares que entraram no estoque." cta={{ href: '/produtos', label: 'Catálogo completo' }} />
              <ProductGrid products={newest} />
            </section>
          )}

          {deals.length > 1 && (
            <section className="secao">
              <SectionHead label="Ofertas" title="Preço de enigma" description="Pares com desconto aplicado direto no catálogo." cta={{ href: '/produtos?ordem=menor-preco', label: 'Menor preço' }} />
              <ProductGrid products={deals} />
            </section>
          )}
        </>
      )}

      <section className="editorial secao">
        <div className="editorial-foto">
          <img src="/modelos/tn3.jpg" alt="" loading="lazy" decoding="async" />
          <span className="editorial-selo">Curadoria Charada</span>
        </div>
        <div className="editorial-texto">
          <p className="rotulo-mono">Como escolhemos</p>
          <h2 className="titulo-secao">Poucos pares. Nenhum mistério.</h2>
          <p>A vitrine é enxuta de propósito: as linhas que a gente conhece e gosta de vender, em várias cores e numerações.</p>
          <p>O estoque é por tamanho e muda a cada venda. Se o seu número aparece para escolher, ele está disponível de verdade.</p>
          <Link href="/ajuda" className="link-seta">Entender a compra <span aria-hidden="true">↗</span></Link>
        </div>
      </section>

      <TrustBar />

      {shots.length > 0 && (
        <section className="secao">
          <SectionHead label="Na rua com a Charada" title="@charadaimportss_" cta={{ href: INSTAGRAM_URL, label: 'Seguir no Instagram', external: true }} />
          <ul className="insta">
            {shots.map((u) => (
              <li key={u}><a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" aria-label="Instagram da Charada Imports"><img src={imageUrl(u, 480)} alt="" loading="lazy" decoding="async" /></a></li>
            ))}
          </ul>
        </section>
      )}

      <section className="faq secao">
        <div>
          <p className="rotulo-mono">Informações de compra</p>
          <h2 className="titulo-secao">Antes de fechar</h2>
          <p className="muted">Dúvidas sobre pagamento, prazo, troca e numeração.</p>
          <Link href="/ajuda" className="link-seta">Central de ajuda <span aria-hidden="true">↗</span></Link>
        </div>
        <div className="faq-lista">
          {faq(installments).map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>

      <div className="home-fim">
        <p>Compra com cadastro ou como visitante</p>
        <Link href="/entrar">Entrar na minha conta</Link>
      </div>
    </>
  );
}
