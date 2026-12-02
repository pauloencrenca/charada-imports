'use client';
// Vitrine que alterna sozinha entre famílias (ex.: Nike TN e Nike TN3) a cada 5 s, com abas.
// Para com o mouse ou o foco do teclado em cima, e não passa sozinha com prefers-reduced-motion.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import ProductGrid from './ProductGrid';

const INTERVAL = 5000;

export default function FamilyShowcase({ title, families }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [still, setStill] = useState(true);
  const total = families.length;

  useEffect(() => setStill(window.matchMedia('(prefers-reduced-motion: reduce)').matches), []);
  useEffect(() => {
    if (total < 2 || paused || still) return;
    const id = setTimeout(() => setIndex((i) => (i + 1) % total), INTERVAL);
    return () => clearTimeout(id);
  }, [index, total, paused, still]);

  const family = families[index];
  return (
    <section
      className="secao vitrine-familias revelar"
      aria-label={title}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="secao-titulo">
        <h2 className="titulo-secao">{title}</h2>
        <Link href={`/categoria/${family.slug}`} className="link-forte link-seta">Ver tudo de {family.name} <span aria-hidden="true">→</span></Link>
      </div>
      <div role="tablist" aria-label="Famílias" className="abas-familia">
        {families.map((f, i) => (
          <button
            key={f.slug}
            type="button"
            role="tab"
            id={`aba-${f.slug}`}
            aria-selected={i === index}
            aria-controls="painel-familia"
            className="aba-familia"
            onClick={() => setIndex(i)}
          >
            {f.name}
            {i === index && total > 1 && !still && (
              <span key={index} className={paused ? 'aba-progresso parado' : 'aba-progresso'} style={{ animationDuration: `${INTERVAL}ms` }} />
            )}
          </button>
        ))}
      </div>
      <div key={family.slug} id="painel-familia" role="tabpanel" aria-labelledby={`aba-${family.slug}`} className="painel-familia">
        <ProductGrid products={family.products} />
      </div>
    </section>
  );
}
