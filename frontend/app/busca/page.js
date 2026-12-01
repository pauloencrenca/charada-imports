import ProductListing from '../../components/ProductListing';

export const metadata = { title: 'Busca', robots: { index: false, follow: true } };

export default async function Busca({ searchParams }) {
  const sp = await searchParams;
  const q = typeof sp.q === 'string' ? sp.q.trim().slice(0, 80) : '';
  return (
    <>
      <h1 className="titulo-pagina">{q ? `Resultados para “${q}”` : 'Busca'}</h1>
      {q.length < 2 ? (
        <p className="vazio">Digite ao menos 2 letras para buscar.</p>
      ) : (
        <ProductListing path="/busca" searchParams={sp} filters={{ q }} keep={{ q }} />
      )}
    </>
  );
}
