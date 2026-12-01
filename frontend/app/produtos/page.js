import ProductListing from '../../components/ProductListing';

export const metadata = {
  title: 'Todos os produtos',
  description: 'Todos os tênis importados da Charada Imports.',
  alternates: { canonical: '/produtos' },
};

export default async function Produtos({ searchParams }) {
  return (
    <>
      <h1 className="titulo-pagina">Todos os produtos</h1>
      <ProductListing path="/produtos" searchParams={await searchParams} />
    </>
  );
}
