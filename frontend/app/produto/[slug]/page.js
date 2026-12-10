import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getProduct, getProducts, getMaxInstallments, brl, SITE_URL } from '../../../lib/catalog';
import ProductGrid from '../../../components/ProductGrid';
import ProductGallery from '../../../components/ProductGallery';
import Price from '../../../components/Price';
import { discountLabel } from '../../../lib/catalog';
import { pixDiscountCents } from '../../../lib/promocoes';
import { whatsappUrl } from '../../../lib/whatsapp';
import SizePicker from '../../../components/SizePicker';
import FavoriteButton from '../../../components/FavoriteButton';
import ShareButton from '../../../components/ShareButton';
import ShippingEstimate from '../../../components/ShippingEstimate';
import JsonLd from '../../../components/JsonLd';

const sizeLabel = (size) => String(size).replace('.', ',');

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const p = await getProduct(slug);
  if (!p) return {};
  const description = p.shortDescription ?? `${p.name}, da ${p.brand.name}. Compre na Charada Imports.`;
  const photos = p.images.filter((i) => i.url).map((i) => ({ url: i.url, alt: i.alt }));
  return {
    title: p.name,
    description,
    alternates: { canonical: `/produto/${slug}` },
    openGraph: { title: p.name, description, url: `/produto/${slug}`, images: photos },
  };
}

export default async function Produto({ params }) {
  const { slug } = await params;
  const p = await getProduct(slug);
  if (!p) notFound();
  // Outros modelos da mesma família; se a API falhar, a seção só não aparece.
  const [relatedData, installments] = await Promise.all([
    getProducts({ categoria: p.category.slug, limit: 5 }).catch(() => null),
    getMaxInstallments(),
  ]);
  const related = (relatedData?.items ?? []).filter((r) => r.slug !== p.slug).slice(0, 4);
  const price = p.salePriceCents ?? p.priceCents;
  const firstAvailable = p.variants.find((v) => v.available);
  const sizes = p.variants.filter((v) => v.available).map((v) => sizeLabel(v.size));

  // Dados estruturados (Google Shopping / resultados com preço).
  const url = `${SITE_URL}/produto/${slug}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${url}#produto`,
    url,
    name: p.name,
    description: p.shortDescription ?? p.description ?? undefined,
    image: p.images.filter((i) => i.url).map((i) => i.url),
    brand: { '@type': 'Brand', name: p.brand.name },
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: 'BRL',
      price: ((p.salePriceCents ?? p.priceCents) / 100).toFixed(2),
      availability: p.available ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
  };

  // Trilha (Início > Família > Produto) igual à mostrada na página.
  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Início', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name: p.category.name, item: `${SITE_URL}/categoria/${p.category.slug}` },
      { '@type': 'ListItem', position: 3, name: p.name, item: url },
    ],
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <JsonLd data={breadcrumbLd} />
      <nav aria-label="Você está em" className="trilha">
        <Link href="/">Início</Link> / <Link href={`/categoria/${p.category.slug}`}>{p.category.name}</Link> / <span>{p.name}</span>
      </nav>
      <div className="produto">
        <ProductGallery images={p.images} badge={p.salePriceCents ? <span className="selo">{discountLabel(p)}</span> : null} />
        <div className="produto-info">
          <div className="produto-topo">
            <p className="cartao-marca"><Link href={`/marca/${p.brand.slug}`}>{p.brand.name}</Link></p>
            <div className="produto-acoes">
              <ShareButton title={p.name} />
              <FavoriteButton slug={p.slug} name={p.name} large />
            </div>
          </div>
          <h1 className="titulo-produto">{p.name}</h1>
          <Price product={p} large />
          {installments > 1 && p.available && (
            <p className="parcelas">{brl(price - pixDiscountCents(price))} no Pix (5% off) · ou {installments}x de {brl(Math.ceil(price / installments))} sem juros</p>
          )}
          {p.shortDescription && <p>{p.shortDescription}</p>}

          <SizePicker product={{ name: p.name, variants: p.variants, priceCents: p.salePriceCents ?? p.priceCents }} />
          {firstAvailable && <ShippingEstimate variantId={firstAvailable.id} />}
          <ul className="garantias">
            <li>Frete grátis acima de R$ 499 e envio em até 24h úteis</li>
            <li>Nota fiscal e garantia em todo pedido</li>
            <li>Primeira troca de numeração grátis e 7 dias para desistir (<Link href="/ajuda#trocas">trocas e devoluções</Link>)</li>
            <li>Pagamento por Pix ou cartão, com ambiente seguro do Mercado Pago</li>
            <li>Dúvida sobre tamanho? <a href={whatsappUrl(`Olá, Charada! Tenho uma dúvida sobre o tamanho do ${p.name}.`)} target="_blank" rel="noopener noreferrer">Chama no WhatsApp</a></li>
          </ul>

          {p.description && (
            <details className="descricao" open>
              <summary>Descrição</summary>
              <p>{p.description}</p>
            </details>
          )}
          <details className="descricao">
            <summary>Ficha técnica</summary>
            <dl className="ficha">
              <dt>Marca</dt><dd>{p.brand.name}</dd>
              <dt>Modelo</dt><dd>{p.category.name}</dd>
              <dt>Tamanhos em estoque</dt><dd>{sizes.length ? sizes.join(', ') : 'Nenhum no momento'}</dd>
              <dt>Numeração</dt><dd>Brasileira (<Link href="/ajuda#medidas">tabela de medidas</Link>)</dd>
            </dl>
          </details>
        </div>
      </div>
      {related.length > 0 && (
        <section className="secao revelar">
          <div className="secao-titulo">
            <h2 className="titulo-secao">Mais {p.category.name}</h2>
            <Link href={`/categoria/${p.category.slug}`} className="link-forte link-seta">Ver todos <span aria-hidden="true">→</span></Link>
          </div>
          <ProductGrid products={related} />
        </section>
      )}
    </>
  );
}
