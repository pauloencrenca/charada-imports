'use client';
// Upload direto ao Cloudinary: a API assina, o navegador envia o arquivo, a API registra a foto.
import { useState } from 'react';
import { api, errorText } from '../../lib';

const MAX_MB = 10;

export default function Images({ product, onChange }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const file = f.get('file');
    if (!file?.size) return setError('Escolha uma foto');
    if (file.size > MAX_MB * 1024 * 1024) return setError(`A foto deve ter até ${MAX_MB} MB`);
    setBusy(true);
    setError('');
    try {
      const sig = await api('/uploads/signature', { method: 'POST', body: {} });
      const up = new FormData();
      up.append('file', file);
      up.append('api_key', sig.apiKey);
      up.append('timestamp', String(sig.timestamp));
      up.append('folder', sig.folder);
      up.append('signature', sig.signature);
      const res = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`, { method: 'POST', body: up });
      const uploaded = await res.json();
      if (!res.ok) throw new Error(uploaded?.error?.message ?? 'Falha no envio ao Cloudinary');
      const p = await api(`/products/${product.id}/images`, {
        method: 'POST',
        body: {
          publicId: uploaded.public_id, url: uploaded.secure_url, altText: f.get('altText'),
          width: uploaded.width, height: uploaded.height, position: product.images.length,
        },
      });
      onChange(p);
      form.reset();
    } catch (err) {
      setError(err.status ? errorText(err) : err.message);
    } finally {
      setBusy(false);
    }
  }

  async function act(path, opts) {
    setError('');
    try { onChange(await api(path, opts)); } catch (err) { setError(errorText(err)); }
  }

  // Troca de lugar com a vizinha (posições viram 0, 1, 2… na ordem mostrada).
  async function move(i, delta) {
    const other = product.images[i + delta];
    if (!other) return;
    await act(`/images/${product.images[i].id}`, { method: 'PATCH', body: { position: i + delta } });
    await act(`/images/${other.id}`, { method: 'PATCH', body: { position: i } });
  }
  async function editAlt(img) {
    const altText = window.prompt('Texto alternativo (descreva a foto para quem não enxerga):', img.altText);
    if (altText?.trim()) act(`/images/${img.id}`, { method: 'PATCH', body: { altText } });
  }
  function remover(img) {
    if (window.confirm('Remover esta foto do produto?')) act(`/images/${img.id}`, { method: 'DELETE' });
  }

  return (
    <div className="card stack">
      {product.images.length === 0 ? <p className="muted">Sem fotos: a loja mostra a imagem substituta.</p> : (
        <ul className="images">
          {product.images.map((img, i) => (
            <li key={img.id}>
              <img src={img.url} alt={img.altText} />
              <span className="small">{i === 0 ? 'Capa · ' : ''}{img.altText}</span>
              <span className="row">
                <button type="button" className="btn-link" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Mover para antes">←</button>
                <button type="button" className="btn-link" onClick={() => move(i, 1)} disabled={i === product.images.length - 1} aria-label="Mover para depois">→</button>
                <button type="button" className="btn-link" onClick={() => editAlt(img)}>Texto</button>
                <button type="button" className="btn-link erro" onClick={() => remover(img)}>Remover</button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={enviar} className="stack">
        <label>Foto<input name="file" type="file" accept="image/jpeg,image/png,image/webp" required /></label>
        <label>Texto alternativo (obrigatório)<input name="altText" required maxLength={160} placeholder="Ex.: Tênis branco visto de lado" /></label>
        <button type="submit" disabled={busy}>{busy ? 'Enviando…' : 'Enviar foto'}</button>
      </form>
      {error && <p className="erro" role="alert">{error}</p>}
    </div>
  );
}
