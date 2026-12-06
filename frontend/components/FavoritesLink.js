'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { readFavorites, onFavoritesChange } from '../lib/favoritos';

export default function FavoritesLink() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const update = () => setCount(readFavorites().length);
    update();
    return onFavoritesChange(update);
  }, []);
  return (
    <Link href="/favoritos" className="carrinho-topo favoritos-topo" aria-label={`Favoritos, ${count} ${count === 1 ? 'modelo' : 'modelos'}`}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z" /></svg>
      {count > 0 && <span className="carrinho-contador" aria-hidden="true">{count}</span>}
    </Link>
  );
}
