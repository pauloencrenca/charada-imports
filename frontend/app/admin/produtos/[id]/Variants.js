'use client';
import { useState } from 'react';
import { api, errorText } from '../../lib';

function VariantRow({ v, onChange, setError }) {
  const [qty, setQty] = useState(String(v.stockQty));
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const dirty = qty !== String(v.stockQty);

  async function patch(body) {
    setBusy(true);
    setError('');
    try {
      const p = await api(`/variants/${v.id}`, { method: 'PATCH', body });
      onChange(p);
      setReason('');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <tr className={v.active ? '' : 'muted'}>
      <td>{String(v.size).replace('.', ',')}</td>
      <td>{v.sku ?? '—'}</td>
      <td>
        <input type="number" min={v.reservedQty} max={100000} value={qty} onChange={(e) => setQty(e.target.value)}
          className="qty" aria-label={`Estoque do tamanho ${v.size}`} />
      </td>
      <td>{v.reservedQty}</td>
      <td>{v.stockQty - v.reservedQty}</td>
      <td className="row">
        {dirty && <>
          <input placeholder="Motivo (opcional)" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} />
          <button type="button" disabled={busy} onClick={() => patch({ stockQty: Number(qty), ...(reason ? { reason } : {}) })}>Salvar</button>
        </>}
        <button type="button" className="btn-link" disabled={busy} onClick={() => patch({ active: !v.active })}>
          {v.active ? 'Desativar' : 'Ativar'}
        </button>
      </td>
    </tr>
  );
}

export default function Variants({ product, onChange }) {
  const [error, setError] = useState('');

  async function adicionar(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setError('');
    try {
      const p = await api(`/products/${product.id}/variants`, {
        method: 'POST',
        body: { size: Number(String(f.get('size')).replace(',', '.')), sku: f.get('sku') || null, stockQty: Number(f.get('stockQty') || 0) },
      });
      onChange(p);
      form.reset();
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <div className="card stack">
      {product.variants.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Tamanho</th><th>SKU</th><th>Estoque</th><th>Reservado</th><th>Disponível</th><th></th></tr></thead>
            <tbody>
              {product.variants.map((v) => (
                // key com o estoque: depois de salvar, o campo volta a mostrar o valor do servidor
                <VariantRow key={`${v.id}-${v.stockQty}-${v.active}`} v={v} onChange={onChange} setError={setError} />
              ))}
            </tbody>
          </table>
        </div>
      )}
      <form onSubmit={adicionar} className="row">
        <input name="size" placeholder="Tamanho (ex.: 40 ou 40,5)" required inputMode="decimal" aria-label="Tamanho" />
        <input name="sku" placeholder="SKU (opcional)" aria-label="SKU" />
        <input name="stockQty" type="number" min={0} placeholder="Estoque" aria-label="Estoque inicial" />
        <button type="submit">Adicionar tamanho</button>
      </form>
      {error && <p className="erro" role="alert">{error}</p>}
    </div>
  );
}
