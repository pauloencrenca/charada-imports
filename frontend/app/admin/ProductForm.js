'use client';
// Formulário de dados e preço do produto (usado em "novo" e em "editar").
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, errorText, reaisToCents, centsToReais, toLocalInput, fromLocalInput, STATUS_LABEL } from './lib';

export default function ProductForm({ product, onSaved }) {
  const [lookups, setLookups] = useState(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => { api('/cadastros').then(setLookups).catch((err) => setError(errorText(err))); }, []);

  async function salvar(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const priceCents = reaisToCents(f.get('price'));
    const promoPriceCents = reaisToCents(f.get('promo'));
    if (!Number.isInteger(priceCents) || Number.isNaN(promoPriceCents)) {
      setError('Preço inválido: use o formato 199,90');
      return;
    }
    const body = {
      name: f.get('name'),
      brandId: Number(f.get('brandId')),
      categoryId: Number(f.get('categoryId')),
      shortDescription: f.get('shortDescription') || null,
      description: f.get('description') || null,
      priceCents,
      promoPriceCents,
      promoStartsAt: fromLocalInput(f.get('promoStartsAt')),
      promoEndsAt: fromLocalInput(f.get('promoEndsAt')),
      status: f.get('status'),
      isFeatured: f.get('isFeatured') === 'on',
    };
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      const result = await api(product ? `/products/${product.id}` : '/products', { method: product ? 'PUT' : 'POST', body });
      setSaved(true);
      onSaved?.(result);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  if (!lookups) return <p className="muted">{error || 'Carregando…'}</p>;
  if (!lookups.brands.length || !lookups.categories.length) {
    return <p>Cadastre antes ao menos uma marca e uma categoria em <Link href="/admin/cadastros">Marcas e categorias</Link>.</p>;
  }

  const p = product ?? {};
  return (
    <form onSubmit={salvar} className="card stack" key={p.id ?? 'novo'}>
      <label>Nome<input name="name" defaultValue={p.name} required minLength={2} maxLength={160} /></label>
      <div className="grid2">
        <label>Marca
          <select name="brandId" defaultValue={p.brandId} required>
            {lookups.brands.map((b) => <option key={b.id} value={b.id}>{b.name}{b.active ? '' : ' (inativa)'}</option>)}
          </select>
        </label>
        <label>Categoria
          <select name="categoryId" defaultValue={p.categoryId} required>
            {lookups.categories.map((c) => <option key={c.id} value={c.id}>{c.name}{c.active ? '' : ' (inativa)'}</option>)}
          </select>
        </label>
      </div>
      <label>Resumo<input name="shortDescription" defaultValue={p.shortDescription ?? ''} maxLength={255} /></label>
      <label>Descrição<textarea name="description" defaultValue={p.description ?? ''} rows={5} maxLength={5000} /></label>
      <div className="grid2">
        <label>Preço (R$)<input name="price" inputMode="decimal" placeholder="199,90" defaultValue={centsToReais(p.priceCents)} required /></label>
        <label>Preço promocional (R$)<input name="promo" inputMode="decimal" placeholder="vazio = sem promoção" defaultValue={centsToReais(p.promoPriceCents)} /></label>
        <label>Promoção começa<input name="promoStartsAt" type="datetime-local" defaultValue={toLocalInput(p.promoStartsAt)} /></label>
        <label>Promoção termina<input name="promoEndsAt" type="datetime-local" defaultValue={toLocalInput(p.promoEndsAt)} /></label>
      </div>
      <div className="grid2">
        <label>Status
          <select name="status" defaultValue={p.status ?? 'draft'}>
            {Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="check"><input name="isFeatured" type="checkbox" defaultChecked={p.isFeatured} /> Destaque na página inicial</label>
      </div>
      {error && <p className="erro" role="alert">{error}</p>}
      {saved && <p className="ok" role="status">Salvo.</p>}
      <button type="submit" disabled={busy}>{busy ? 'Salvando…' : product ? 'Salvar alterações' : 'Cadastrar produto'}</button>
    </form>
  );
}
