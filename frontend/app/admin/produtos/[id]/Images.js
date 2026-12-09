'use client';
// Upload direto ao Cloudinary: a API assina, o navegador envia o arquivo, a API registra a foto.
import { useState } from 'react';
import { api, errorText } from '../../lib';

const MAX_MB = 10; // limite também do plano grátis do Cloudinary
const MAX_FILES = 20;

export default function Images({ product, onChange }) {
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(''); // "3 de 10" durante o envio

  // Várias fotos de uma vez, uma depois da outra. Sem texto digitado, usa o nome do produto (editável depois em "Texto").
  async function enviar(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const files = f.getAll('file').filter((file) => file?.size);
    if (!files.length) return setError('Escolha ao menos uma foto');
    if (files.length > MAX_FILES) return setError(`Envie até ${MAX_FILES} fotos por vez`);
    const big = files.find((file) => file.size > MAX_MB * 1024 * 1024);
    if (big) return setError(`"${big.name}" passa de ${MAX_MB} MB`);
    const altText = String(f.get('altText') ?? '').trim() || product.name;
    setError('');
    let position = product.images.length;
    let done = 0;
    try {
      const sig = await api('/uploads/signature', { method: 'POST', body: {} }); // vale para o lote todo (Cloudinary aceita por 1 hora)
      for (const file of files) {
        setProgress(`${done + 1} de ${files.length}`);
        const up = new FormData();
        up.append('file', file);
        up.append('api_key', sig.apiKey);
        up.append('timestamp', String(sig.timestamp));
        up.append('folder', sig.folder);
        up.append('allowed_formats', sig.allowed_formats); // assinado pela API: o Cloudinary recusa outros formatos
        up.append('signature', sig.signature);
        const res = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`, { method: 'POST', body: up });
        const uploaded = await res.json();
        if (!res.ok) throw new Error(`"${file.name}": ${uploaded?.error?.message ?? 'falha no envio ao Cloudinary'}`);
        const p = await api(`/products/${product.id}/images`, {
          method: 'POST',
          body: {
            publicId: uploaded.public_id, url: uploaded.secure_url, altText,
            width: uploaded.width, height: uploaded.height, position: position++,
          },
        });
        onChange(p);
        done++;
      }
      form.reset();
    } catch (err) {
      const msg = err.status ? errorText(err) : err.message;
      setError(done ? `${done} de ${files.length} foto(s) enviadas. Parou em: ${msg}` : msg);
    } finally {
      setProgress('');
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
        <label>Fotos (pode escolher várias)<input name="file" type="file" accept="image/jpeg,image/png,image/webp" multiple required /></label>
        <label>Texto alternativo<input name="altText" maxLength={160} placeholder={`Vazio = "${product.name}" (dá para ajustar cada foto depois em "Texto")`} /></label>
        <button type="submit" disabled={Boolean(progress)}>{progress ? `Enviando ${progress}…` : 'Enviar fotos'}</button>
      </form>
      {error && <p className="erro" role="alert">{error}</p>}
    </div>
  );
}
