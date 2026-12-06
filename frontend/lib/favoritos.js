'use client';
// Favoritos (no navegador): só os slugs. Nome, preço e foto vêm sempre da API.
const KEY = 'charada_favoritos';
const MAX = 60;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function readFavorites() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return (Array.isArray(raw) ? [...new Set(raw)] : []).filter((s) => typeof s === 'string' && SLUG.test(s)).slice(0, MAX);
  } catch {
    return [];
  }
}

// Liga/desliga e avisa os outros botões e o contador do topo. Devolve se ficou favorito.
export function toggleFavorite(slug) {
  const list = readFavorites();
  const on = !list.includes(slug);
  const next = on ? [slug, ...list].slice(0, MAX) : list.filter((s) => s !== slug);
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* navegador sem armazenamento */ }
  window.dispatchEvent(new Event('favoritos'));
  return on;
}

// Assina mudanças (nesta aba e em outras).
export function onFavoritesChange(fn) {
  window.addEventListener('favoritos', fn);
  window.addEventListener('storage', fn);
  return () => { window.removeEventListener('favoritos', fn); window.removeEventListener('storage', fn); };
}
