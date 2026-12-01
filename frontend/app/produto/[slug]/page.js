import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getProduct, SITE_URL } from '../../../lib/catalog';
import ProductImage from '../../../components/ProductImage';
import Price from '../../../components/Price';
import { discountLabel, WHATSAPP_URL } from '../../../lib/catalog';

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
        <div className="galeria">
          {p.images.map((img, i) => <ProductImage key={i} image={img} eager={i === 0} tint={i} />)}
          {p.salePriceCents && <span className="selo">{discountLabel(p)}</span>}
        </div>
        <div className="produto-info">
          <p className="cartao-marca">{p.brand.name}</p>
          <h1 className="titulo-produto">{p.name}</h1>
          <Price product={p} large />
          {p.shortDescription && <p>{p.shortDescription}</p>}

          <h2 className="rotulo">Tamanhos</h2>
          {p.variants.length > 0 ? (
            <ul className="tamanhos">
              {p.variants.map((v) => (
                <li key={v.size} className={v.available ? '' : 'indisponivel'}>
                  {sizeLabel(v.size)}
                  {!v.available && <span className="sr-only"> (esgotado)</span>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Sem tamanhos cadastrados.</p>
          )}
          {!p.available && <p className="erro">Esgotado no momento.</p>}
          <button type="button" className="botao botao-largo" disabled>Compra online em breve</button>
          <ul className="garantias">
            <li>Enviamos para todo o Brasil pelos Correios</li>
            <li>Dúvida sobre tamanho? <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">Chama no WhatsApp</a></li>
          </ul>

          {p.description && (
            <details className="descricao" open>
              <summary>Descrição</summary>
              <p>{p.description}</p>
            </details>
          )}
        </div>
      </div>
    </>
  );
}
