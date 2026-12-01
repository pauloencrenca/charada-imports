'use client';
import { useEffect, useState } from 'react';
import { api, errorText } from '../lib';

function LookupBlock({ title, kind, items, onCreated }) {
  const [error, setError] = useState('');

  async function criar(e) {
    e.preventDefault();
    const form = e.currentTarget;
    setError('');
    try {
      await api(`/cadastros/${kind}`, { method: 'POST', body: { name: new FormData(form).get('name') } });
      form.reset();
      onCreated();
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <section className="card stack">
      <h2>{title}</h2>
      {items.length === 0 ? <p className="muted">Nenhuma ainda.</p> : (
        <ul className="plain">
          {items.map((i) => <li key={i.id}>{i.name}{i.active ? '' : ' (inativa)'}{i.is_demo ? ' · DEMO' : ''}</li>)}
        </ul>
      )}
      <form onSubmit={criar} className="row">
        <input name="name" required minLength={2} maxLength={80} placeholder="Nome" aria-label={`Nova ${title}`} />
        <button type="submit">Adicionar</button>
      </form>
      {error && <p className="erro" role="alert">{error}</p>}
    </section>
  );
}

export default function LookupsPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const load = () => api('/cadastros').then(setData).catch((err) => setError(errorText(err)));
  useEffect(() => { load(); }, []);

  if (!data) return <p className={error ? 'erro' : 'muted'}>{error || 'Carregando…'}</p>;
  return (
    <>
      <h1>Marcas e categorias</h1>
      <div className="grid2">
        <LookupBlock title="Marcas" kind="marcas" items={data.brands} onCreated={load} />
        <LookupBlock title="Categorias" kind="categorias" items={data.categories} onCreated={load} />
      </div>
    </>
  );
}
