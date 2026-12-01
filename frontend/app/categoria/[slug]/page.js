import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getCategories } from '../../../lib/catalog';
import ProductListing from '../../../components/ProductListing';

const findCategory = async (slug) => (await getCategories()).find((c) => c.slug === slug);

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const category = await findCategory(slug);
  if (!category) return {};
  return {
    title: category.name,
    description: `${category.name}: tênis importados na Charada Imports.`,
    alternates: { canonical: `/categoria/${slug}` },
  };
}

export default async function Categoria({ params, searchParams }) {
  const { slug } = await params;
  const category = await findCategory(slug);
  if (!category) notFound();
  return (
    <>
      <nav aria-label="Você está em" className="trilha"><Link href="/">Início</Link> / <span>{category.name}</span></nav>
      <h1 className="titulo-pagina">{category.name}</h1>
      <ProductListing path={`/categoria/${slug}`} searchParams={await searchParams} filters={{ categoria: slug }} />
    </>
  );
}
