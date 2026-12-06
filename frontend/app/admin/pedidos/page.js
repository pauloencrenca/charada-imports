'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, errorText, formatBRL, formatDateTime, ORDER_STATUS_LABEL } from '../lib';

export default function OrdersPage() {
  const [status, setStatus] = useState('paid'); // abre no que precisa de ação: pagos a enviar
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams({ page: String(page), ...(status ? { status } : {}), ...(q.trim() ? { q: q.trim() } : {}) });
    const t = setTimeout(() => {
      api(`/orders?${params}`).then((d) => { setData(d); setError(''); }).catch((err) => setError(errorText(err)));
    }, 250);
    return () => clearTimeout(t);
  }, [status, q, page]);

  const filtro = (s) => () => { setStatus(s); setPage(1); };
  return (
    <>
      <h1>Pedidos</h1>
      <div className="adm-acoes">
        <button type="button" className={status === '' ? '' : 'btn-link'} onClick={filtro('')}>Todos</button>
        {Object.entries(ORDER_STATUS_LABEL).map(([s, label]) => (
          <button key={s} type="button" className={status === s ? '' : 'btn-link'} onClick={filtro(s)}>
            {label}{data?.counts?.[s] ? ` (${data.counts[s]})` : ''}
          </button>
        ))}
      </div>
      <input type="search" placeholder="Buscar por código, nome ou e-mail" value={q} aria-label="Buscar pedidos"
        onChange={(e) => { setQ(e.target.value); setPage(1); }} />
      {error && <p className="erro" role="alert">{error}</p>}
      {!data ? <p className="muted">Carregando…</p> : data.items.length === 0 ? <p className="muted">Nenhum pedido.</p> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Pedido</th><th>Cliente</th><th>Status</th><th>Total</th><th>Data</th></tr></thead>
            <tbody>
              {data.items.map((o) => (
                <tr key={o.id}>
                  <td>
                    <Link href={`/admin/pedidos/${o.id}`}>{o.code}</Link>
                    <div className="muted small">{o.itemCount} par(es) · {o.paymentMethod === 'pix' ? 'Pix' : 'Cartão'}</div>
                  </td>
                  <td>{o.customerName}<div className="muted small">{o.city}/{o.uf}</div></td>
                  <td><span className={`tag tag-${o.status}`}>{ORDER_STATUS_LABEL[o.status] ?? o.status}</span></td>
                  <td className="nowrap">{formatBRL(o.totalCents)}</td>
                  <td className="small">{formatDateTime(o.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data?.totalPages > 1 && (
        <div className="adm-acoes">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</button>
          <span className="muted">Página {page} de {data.totalPages}</span>
          <button type="button" disabled={page >= data.totalPages} onClick={() => setPage(page + 1)}>Próxima</button>
        </div>
      )}
    </>
  );
}
