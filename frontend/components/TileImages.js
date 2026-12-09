'use client';
// Fotos que se revezam no fundo de um bloco de marca ou família (ex.: os tênis da Nike, um de cada vez).
// Troca a cada 3 s com fade; com prefers-reduced-motion fica parada na primeira.
import { useEffect, useState } from 'react';
import { imageUrl } from '../lib/imagem';

const INTERVAL = 3000;

export default function TileImages({ urls, offset = 0 }) {
  const [index, setIndex] = useState(0);
  const total = urls.length;
  useEffect(() => {
    if (total < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // offset desencontra os blocos para não trocarem todos juntos
    let id;
    const start = setTimeout(() => { setIndex((i) => (i + 1) % total); id = setInterval(() => setIndex((i) => (i + 1) % total), INTERVAL); }, INTERVAL + offset * 700);
    return () => { clearTimeout(start); clearInterval(id); };
  }, [total, offset]);
  if (!total) return null;
  return (
    <span className="estilo-fotos" aria-hidden="true">
      {urls.map((u, i) => <img key={u} src={imageUrl(u, 640)} alt="" loading="lazy" decoding="async" className={i === index ? 'ativa' : ''} />)}
    </span>
  );
}
