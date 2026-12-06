import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getProducts, toQuery, SORTS } from '../lib/catalog';
import ProductGrid from './ProductGrid';
import WhatsAppNotice from './WhatsAppNotice';

// Filtros com valores fixos: nada digitado na URL chega cru à API.
const FAIXAS = [
  ['ate-300', 'Até R$ 300', { precoMax: 300 }],
  ['300-500', 'R$ 300 a R$ 500', { precoMin: 300, precoMax: 500 }],
  ['500-800', 'R$ 500 a R$ 800', { precoMin: 500, precoMax: 800 }],
  ['acima-800', 'Acima de R$ 800', { precoMin: 800 }],
];
const TAMANHOS = ['34', '35', '36', '37', '38', '39', '40', '41', '42', '43', '44'];

// Listagem paginada com ordenação, usada em /produtos, /categoria/[slug] e /busca.
// `filters` vai para a API; `keep` são os parâmetros que ficam na URL (ex.: q da busca).
export default async function ProductListing({ path, searchParams, filters = {}, keep = {} }) {
  const page = Math.max(1, Number.parseInt(searchParams.pagina, 10) || 1);
  const ordem = SORTS.some(([v]) => v === searchParams.ordem) ? searchParams.ordem : undefined;
  const faixa = FAIXAS.find(([v]) => v === searchParams.faixa);
  const tamanho = TAMANHOS.includes(searchParams.tamanho) ? searchParams.tamanho : undefined;
  let data;
  try {
    data = await getProducts({ ...filters, ...faixa?.[2], tamanho, page, ordem });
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
    const qs = toQuery({ ...keep, ordem, faixa: faixa?.[0], tamanho, ...changes, pagina: changes.pagina > 1 ? changes.pagina : undefined });
    return qs ? `${path}?${qs}` : path;
  };

  const filtrando = Boolean(faixa || tamanho);
  const chip = (ativo, link, label) => (
    <Link key={label} href={link} aria-current={ativo ? 'true' : undefined} className={ativo ? 'ativo' : ''} scroll={false}>{label}</Link>
  );
  const filtros = (
    <details className="filtros" open={filtrando || undefined}>
      <summary>Filtrar{filtrando ? ` (${[faixa, tamanho].filter(Boolean).length})` : ''}</summary>
      <div className="filtros-grupo">
        <p>Tamanho</p>
        <nav aria-label="Filtrar por tamanho" className="ordenar filtros-chips">
          {TAMANHOS.map((t) => chip(tamanho === t, href({ tamanho: tamanho === t ? undefined : t }), t))}
        </nav>
      </div>
      <div className="filtros-grupo">
        <p>Faixa de preço</p>
        <nav aria-label="Filtrar por preço" className="ordenar filtros-chips">
          {FAIXAS.map(([v, label]) => chip(faixa?.[0] === v, href({ faixa: faixa?.[0] === v ? undefined : v }), label))}
        </nav>
      </div>
      {filtrando && <Link href={href({ faixa: undefined, tamanho: undefined })} className="link-forte">Limpar filtros</Link>}
    </details>
  );

  if (data.items.length === 0 && filtrando) {
    return (
      <>
        {filtros}
        <div className="vazio">
          <p>Nenhum modelo com esses filtros.</p>
          <Link href={href({ faixa: undefined, tamanho: undefined })} className="botao botao-contorno">Limpar filtros</Link>
        </div>
      </>
    );
  }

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
      {filtros}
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
