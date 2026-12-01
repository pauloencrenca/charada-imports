import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getBrands, getCategories } from '../../../lib/catalog';
import ProductListing from '../../../components/ProductListing';

const findBrand = async (slug) => (await getBrands()).find((b) => b.slug === slug);

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const brand = await findBrand(slug);
  if (!brand) return {};
  return {
    title: brand.name,
    description: `Tênis ${brand.name} na Charada Imports.`,
    alternates: { canonical: `/marca/${slug}` },
  };
}

export default async function Marca({ params, searchParams }) {
  const { slug } = await params;
  const query = await searchParams;
  const [brand, families] = await Promise.all([findBrand(slug), getCategories(slug).catch(() => [])]);
  if (!brand) notFound();
  // Família desconhecida na URL: mostra todos os modelos da marca.
  const family = families.find((f) => f.slug === query.familia);
  const path = `/marca/${slug}`;
  return (
    <>
      <nav aria-label="Você está em" className="trilha">
        <Link href="/">Início</Link> / {family ? <><Link href={path}>{brand.name}</Link> / <span>{family.name}</span></> : <span>{brand.name}</span>}
      </nav>
      <h1 className="titulo-pagina">{family ? `${brand.name} · ${family.name}` : brand.name}</h1>
      {families.length > 1 && (
        <nav aria-label={`Modelos ${brand.name}`} className="ordenar familias">
          <Link href={path} aria-current={!family ? 'true' : undefined} className={!family ? 'ativo' : ''}>Todos</Link>
          {families.map((f) => (
            <Link key={f.slug} href={`${path}?familia=${f.slug}`} aria-current={family?.slug === f.slug ? 'true' : undefined} className={family?.slug === f.slug ? 'ativo' : ''}>
              {f.name}
            </Link>
          ))}
        </nav>
      )}
      <ProductListing
        path={path}
        searchParams={query}
        filters={{ marca: slug, categoria: family?.slug }}
        keep={{ familia: family?.slug }}
      />
    </>
  );
}
