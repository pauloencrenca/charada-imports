'use client';
import { useState } from 'react';

// Compartilhar pelo menu do celular; no computador, copia o link.
export default function ShareButton({ title }) {
  const [copiado, setCopiado] = useState(false);
  async function compartilhar() {
    const url = window.location.href;
    if (navigator.share) return navigator.share({ title, url }).catch(() => {});
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch { /* sem permissão de área de transferência */ }
  }
  return (
    <button type="button" className="link-acao" onClick={compartilhar}>
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 12v7h16v-7M12 3v12M7 8l5-5 5 5" /></svg>
      <span aria-live="polite">{copiado ? 'Link copiado!' : 'Compartilhar'}</span>
    </button>
  );
}
