'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, errorText, formatBRL, STATUS_LABEL } from './lib';

export default function ProductsPage() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams({ page: String(page), ...(q.trim() ? { q: q.trim() } : {}) });
    const t = setTimeout(() => {
      api(`/products?${params}`).then(setData).catch((err) => setError(errorText(err)));
    }, 250); // espera parar de digitar
    return () => clearTimeout(t);
  }, [q, page]);

  return (
    <>
      <div className="row between">
        <h1>Produtos</h1>
        <Link href="/admin/produtos/novo" className="btn">Novo produto</Link>
      </div>
      <input type="search" placeholder="Buscar por nome" value={q} aria-label="Buscar produtos"
        onChange={(e) => { setQ(e.target.value); setPage(1); }} />
      {error && <p className="erro" role="alert">{error}</p>}
      {!data ? <p className="muted">Carregando…</p> : data.items.length === 0 ? <p className="muted">Nenhum produto.</p> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th></th><th>Produto</th><th>Status</th><th>Preço</th><th>Estoque</th></tr></thead>
            <tbody>
              {data.items.map((p) => (
                <tr key={p.id}>
                  <td className="thumb">{p.imageUrl ? <img src={p.imageUrl} alt="" /> : <span className="no-img" />}</td>
                  <td>
                    <Link href={`/admin/produtos/${p.id}`}>{p.name}</Link>
                    <div className="muted small">{p.brand} · {p.category}{p.isDemo ? ' · DEMO' : ''}</div>
                  </td>
                  <td><span className={`tag tag-${p.status}`}>{STATUS_LABEL[p.status]}</span></td>
                  <td>
                    {p.promoPriceCents ? <><s className="muted">{formatBRL(p.priceCents)}</s> {formatBRL(p.promoPriceCents)}</> : formatBRL(p.priceCents)}
                  </td>
                  <td className={p.stockTotal === 0 ? 'erro' : ''}>{p.stockTotal}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data?.totalPages > 1 && (
        <div className="row">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</button>
          <span className="muted">Página {page} de {data.totalPages}</span>
          <button type="button" disabled={page >= data.totalPages} onClick={() => setPage(page + 1)}>Próxima</button>
        </div>
      )}
    </>
  );
}
