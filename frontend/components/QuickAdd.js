'use client';
// "Adicionar à sacola" direto do card: abre os tamanhos com estoque e põe 1 par na sacola.
import { useState } from 'react';
import Link from 'next/link';
import { cartWith, writeCart, shopApi, toItems, sizeLabel } from '../lib/shop';

export default function QuickAdd({ slug, name }) {
  const [variants, setVariants] = useState(null); // null = fechado
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // { ok, text }

  async function abrir() {
    setBusy(true);
    setMsg(null);
    try {
      const p = await shopApi(`/catalog/products/${encodeURIComponent(slug)}`);
      setVariants(p.variants.filter((v) => v.available));
    } catch (e) {
      setMsg({ ok: false, text: e.message });
    } finally {
      setBusy(false);
    }
  }

  // Mesma conferência da página de produto: a API confirma o estoque antes de gravar a sacola.
  async function adicionar(v) {
    const { items, error } = cartWith(v.id, 1);
    if (error) return setMsg({ ok: false, text: error });
    setBusy(true);
    try {
      const quote = await shopApi('/cart/quote', { items: toItems(items) });
      if (!quote.items.find((l) => l.variantId === v.id)?.available) {
        setMsg({ ok: false, text: 'Esse tamanho acabou de esgotar.' });
      } else {
        writeCart(items);
        setVariants(null);
        setMsg({ ok: true, text: `Tam. ${sizeLabel(v.size)} na sacola.` });
      }
    } catch (e) {
      setMsg({ ok: false, text: e.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rapido">
      {variants ? (
        <fieldset className="rapido-tamanhos">
          <legend className="sr-only">Tamanho do {name}</legend>
          {variants.map((v) => (
            <button key={v.id} type="button" disabled={busy} onClick={() => adicionar(v)} aria-label={`Adicionar tamanho ${sizeLabel(v.size)} à sacola`}>{sizeLabel(v.size)}</button>
          ))}
          <button type="button" className="rapido-fechar" onClick={() => setVariants(null)} aria-label="Fechar tamanhos">×</button>
        </fieldset>
      ) : (
        <button type="button" className="botao botao-contorno rapido-abrir" disabled={busy} aria-busy={busy} onClick={abrir}>
          {busy ? 'Carregando…' : 'Adicionar à sacola'}
        </button>
      )}
      <div aria-live="polite" role="status">
        {msg && <p className={`rapido-msg ${msg.ok ? 'pedido-ok' : 'erro'}`}>{msg.text} {msg.ok && <Link href="/carrinho">Ver sacola</Link>}</p>}
      </div>
    </div>
  );
}
