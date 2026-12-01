'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { readCart, cartCount } from '../lib/shop';

export default function CartButton() {
  const [count, setCount] = useState(0);
  const [bump, setBump] = useState(0); // muda quando o total sobe: reinicia a animação do contador
  const last = useRef(null);
  useEffect(() => {
    const update = () => {
      const n = cartCount(readCart());
      if (last.current !== null && n > last.current) setBump((b) => b + 1);
      last.current = n;
      setCount(n);
    };
    update();
    window.addEventListener('carrinho', update);
    window.addEventListener('storage', update); // outra aba
    return () => { window.removeEventListener('carrinho', update); window.removeEventListener('storage', update); };
  }, []);
  return (
    <Link href="/carrinho" className="carrinho-topo" aria-label={`Sacola, ${count} ${count === 1 ? 'item' : 'itens'}`}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M5 8h14l-1.5 12h-11z" /><path d="M9 8V6a3 3 0 016 0v2" /></svg>
      {count > 0 && <span key={bump} className={`carrinho-contador${bump ? ' pulou' : ''}`} aria-hidden="true">{count}</span>}
    </Link>
  );
}
