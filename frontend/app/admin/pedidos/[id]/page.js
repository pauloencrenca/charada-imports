'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { api, errorText, formatBRL, formatDateTime, ORDER_STATUS_LABEL } from '../../lib';

const size = (n) => String(n).replace('.', ',');
const cep = (c) => `${c.slice(0, 5)}-${c.slice(5)}`;

export default function OrderPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [tracking, setTracking] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api(`/orders/${id}`).then((o) => { setOrder(o); setTracking(o.shipping.trackingCode ?? ''); }).catch((err) => setError(errorText(err)));
  }, [id]);

  async function mudar(status) {
    if (status === 'canceled' && !window.confirm('Cancelar este pedido e devolver os pares ao estoque?')) return;
    setBusy(true); setError('');
    try {
      const body = { status, ...(status === 'shipped' ? { trackingCode: tracking } : {}), ...(note.trim() ? { note: note.trim() } : {}) };
      const o = await api(`/orders/${id}/status`, { method: 'PATCH', body });
      setOrder(o); setNote('');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  if (!order) return <p className={error ? 'erro' : 'muted'}>{error || 'Carregando…'}</p>;
  const a = order.address;
  const c = order.customer;
  return (
    <>
      <p><Link href="/admin/pedidos">← Pedidos</Link></p>
      <div className="adm-acoes between">
        <h1>{order.code}</h1>
        <span className={`tag tag-${order.status}`}>{ORDER_STATUS_LABEL[order.status] ?? order.status}</span>
      </div>
      <p className="muted small">Feito em {formatDateTime(order.createdAt)}{order.paidAt ? ` · pago em ${formatDateTime(order.paidAt)}` : ''} · <a href={`/pedido/${order.code}`} target="_blank" rel="noopener noreferrer">página do cliente</a></p>

      {['paid', 'shipped', 'pending_payment'].includes(order.status) && (
        <section className="card p-3">
          <h2>O que fazer</h2>
          {order.status === 'pending_payment' && <p className="muted">Aguardando o Mercado Pago confirmar o pagamento. Se o cliente desistiu, cancele para liberar os pares.</p>}
          {['paid', 'shipped'].includes(order.status) && (
            <label>Código de rastreio
              <input value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="AA123456789BR" maxLength={40} />
            </label>
          )}
          <label>Observação (opcional, vai para o histórico)
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />
          </label>
          <div className="adm-acoes">
            {order.status === 'paid' && <button type="button" disabled={busy || !tracking.trim()} onClick={() => mudar('shipped')}>Marcar como enviado</button>}
            {order.status === 'shipped' && <button type="button" disabled={busy} onClick={() => mudar('delivered')}>Marcar como entregue</button>}
            {order.status === 'shipped' && <button type="button" className="btn-link" disabled={busy || !tracking.trim()} onClick={() => mudar('shipped')}>Corrigir rastreio</button>}
            {order.status === 'pending_payment' && <button type="button" className="btn-link erro" disabled={busy} onClick={() => mudar('canceled')}>Cancelar pedido</button>}
          </div>
          {order.status === 'paid' && <p className="muted small">Para devolver o dinheiro de um pedido pago, faça o reembolso no Mercado Pago: o pedido muda sozinho para “Reembolsado”.</p>}
        </section>
      )}
      {error && <p className="erro" role="alert">{error}</p>}

      <section>
        <h2>Itens</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Produto</th><th>Tamanho</th><th>Qtd.</th><th>Total</th></tr></thead>
            <tbody>
              {order.items.map((i) => (
                <tr key={`${i.productId}-${i.size}`}>
                  <td>{i.productId ? <Link href={`/admin/produtos/${i.productId}`}>{i.name}</Link> : i.name}{i.sku ? <div className="muted small">SKU {i.sku}</div> : null}</td>
                  <td>{size(i.size)}</td>
                  <td>{i.quantity}</td>
                  <td className="nowrap">{formatBRL(i.lineTotalCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small">Produtos {formatBRL(order.subtotalCents)} · Frete {formatBRL(order.shippingCents)}{order.discountCents ? ` · Desconto ${formatBRL(order.discountCents)}` : ''} · <strong>Total {formatBRL(order.totalCents)}</strong></p>
      </section>

      <div className="grid2">
        <section>
          <h2>Cliente</h2>
          <p>{c.name}<br /><a href={`mailto:${c.email}`}>{c.email}</a>{c.phone ? <><br />{c.phone}</> : null}<br /><span className="muted small">Documento {c.document}</span></p>
        </section>
        <section>
          <h2>Entrega</h2>
          <p>{a.recipientName}<br />{a.street}, {a.number}{a.complement ? ` · ${a.complement}` : ''}<br />{a.district} · {a.city}/{a.uf}<br />CEP {cep(a.cep)}</p>
          <p className="muted small">{order.shipping.carrier} {order.shipping.service}{order.shipping.days ? ` · ${order.shipping.days} dias úteis` : ''}{order.shipping.trackingCode ? ` · rastreio ${order.shipping.trackingCode}` : ''}</p>
        </section>
      </div>

      <section>
        <h2>Pagamentos</h2>
        {order.payments.length === 0 ? <p className="muted">Nenhuma tentativa registrada.</p> : (
          <ul className="plain small">
            {order.payments.map((p) => (
              <li key={p.id}>{formatDateTime(p.createdAt)} · {p.method === 'pix' ? 'Pix' : `Cartão ${p.card ? `${p.card.brand} final ${p.card.last4}` : ''} em ${p.installments}x`} · {formatBRL(p.amountCents)} · <strong>{p.status}</strong>{p.statusDetail ? ` (${p.statusDetail})` : ''} · <span className="muted">MP {p.id}</span></li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2>Histórico</h2>
        <ul className="plain small">
          {order.history.map((h, i) => (
            <li key={i}>{formatDateTime(h.createdAt)} · {ORDER_STATUS_LABEL[h.to] ?? h.to}{h.note ? ` · ${h.note}` : ''}</li>
          ))}
        </ul>
      </section>
    </>
  );
}
