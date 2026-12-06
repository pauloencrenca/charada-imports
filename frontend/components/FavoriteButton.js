'use client';
import { useEffect, useState } from 'react';
import { readFavorites, toggleFavorite, onFavoritesChange } from '../lib/favoritos';

export default function FavoriteButton({ slug, name, large = false }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const update = () => setOn(readFavorites().includes(slug));
    update();
    return onFavoritesChange(update);
  }, [slug]);
  return (
    <button
      type="button"
      className={`favorito${large ? ' favorito-grande' : ''}${on ? ' ativo' : ''}`}
      aria-pressed={on}
      aria-label={on ? `Tirar ${name} dos favoritos` : `Salvar ${name} nos favoritos`}
      onClick={() => setOn(toggleFavorite(slug))}
    >
      <svg viewBox="0 0 24 24" width={large ? 22 : 18} height={large ? 22 : 18} aria-hidden="true" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8">
        <path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z" />
      </svg>
    </button>
  );
}
