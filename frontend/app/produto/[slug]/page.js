import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getProduct, getProducts, SITE_URL } from '../../../lib/catalog';
import ProductGrid from '../../../components/ProductGrid';
import ProductGallery from '../../../components/ProductGallery';
import Price from '../../../components/Price';
import { discountLabel } from '../../../lib/catalog';
import { whatsappUrl } from '../../../lib/whatsapp';
import SizePicker from '../../../components/SizePicker';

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
  const related = ((await getProducts({ categoria: p.category.slug, limit: 5 }).catch(() => null))?.items ?? [])
    .filter((r) => r.slug !== p.slug).slice(0, 4);

  // Dados estruturados (Google Shopping / resultados com preço).
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.name,
    description: p.shortDescription ?? undefined,
    image: p.images.filter((i) => i.url).map((i) => i.url),
    brand: { '@type': 'Brand', name: p.brand.name },
    offers: {
      '@type': 'Offer',
      url: `${SITE_URL}/produto/${slug}`,
      priceCurrency: 'BRL',
      price: ((p.salePriceCents ?? p.priceCents) / 100).toFixed(2),
      availability: p.available ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <nav aria-label="Você está em" className="trilha">
        <Link href="/">Início</Link> / <Link href={`/categoria/${p.category.slug}`}>{p.category.name}</Link> / <span>{p.name}</span>
      </nav>
      <div className="produto">
        <ProductGallery images={p.images} badge={p.salePriceCents ? <span className="selo">{discountLabel(p)}</span> : null} />
        <div className="produto-info">
          <p className="cartao-marca">{p.brand.name}</p>
          <h1 className="titulo-produto">{p.name}</h1>
          <Price product={p} large />
          {p.shortDescription && <p>{p.shortDescription}</p>}

          <SizePicker product={{ name: p.name, variants: p.variants, priceCents: p.salePriceCents ?? p.priceCents }} />
          <ul className="garantias">
            <li>Enviamos para todo o Brasil pelos Correios</li>
            <li>Pagamento por Pix ou cartão, com ambiente seguro do Mercado Pago</li>
            <li>Dúvida sobre tamanho? <a href={whatsappUrl(`Olá, Charada! Tenho uma dúvida sobre o tamanho do ${p.name}.`)} target="_blank" rel="noopener noreferrer">Chama no WhatsApp</a></li>
          </ul>

          {p.description && (
            <details className="descricao" open>
              <summary>Descrição</summary>
              <p>{p.description}</p>
            </details>
          )}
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
