import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getProducts, toQuery, SORTS } from '../lib/catalog';
import ProductGrid from './ProductGrid';
import WhatsAppNotice from './WhatsAppNotice';

// Listagem paginada com ordenação, usada em /produtos, /categoria/[slug] e /busca.
// `filters` vai para a API; `keep` são os parâmetros que ficam na URL (ex.: q da busca).
export default async function ProductListing({ path, searchParams, filters = {}, keep = {} }) {
  const page = Math.max(1, Number.parseInt(searchParams.pagina, 10) || 1);
  const ordem = SORTS.some(([v]) => v === searchParams.ordem) ? searchParams.ordem : undefined;
  let data;
  try {
    data = await getProducts({ ...filters, page, ordem });
  } catch {
    return (
      <WhatsAppNotice
        title="Catálogo indisponível no momento"
        text="Não conseguimos carregar os modelos agora. Enquanto isso, fale com a gente pelo WhatsApp."
      />
    );
  }
  if (!data) notFound();

  const href = (changes) => {
    const qs = toQuery({ ...keep, ordem, ...changes, pagina: changes.pagina > 1 ? changes.pagina : undefined });
    return qs ? `${path}?${qs}` : path;
  };

  if (data.items.length === 0) {
    return (
      <WhatsAppNotice
        title="Nenhum modelo encontrado aqui"
        text="Não achou o que procurava? Pergunte pelo WhatsApp: a gente te diz o que tem disponível."
      />
    );
  }

  return (
    <>
      <div className="barra-lista">
        <p className="muted">{data.total} {data.total === 1 ? 'produto' : 'produtos'}</p>
        <nav aria-label="Ordenar" className="ordenar">
          {SORTS.map(([value, label]) => {
            const ativo = (ordem ?? 'recentes') === value;
            return (
              <Link key={value} href={href({ ordem: value })} aria-current={ativo ? 'true' : undefined} className={ativo ? 'ativo' : ''}>
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
      <ProductGrid products={data.items} />
      {data.totalPages > 1 && (
        <nav aria-label="Páginas" className="paginas">
          {page > 1 && <Link href={href({ pagina: page - 1 })} rel="prev">← Anterior</Link>}
          <span>Página {page} de {data.totalPages}</span>
          {page < data.totalPages && <Link href={href({ pagina: page + 1 })} rel="next">Próxima →</Link>}
        </nav>
      )}
    </>
  );
}
