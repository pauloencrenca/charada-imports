'use client';
// Banners da home passando sozinhos a cada 6 s. Para quando o mouse ou o foco do teclado está no banner,
// e não passa sozinho para quem pediu menos movimento no sistema (prefers-reduced-motion).
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { imageUrl } from '../lib/imagem';

const INTERVAL = 6000;

export default function BannerCarousel({ banners }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const total = banners.length;

  useEffect(() => {
    if (total < 2 || paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % total), INTERVAL);
    return () => clearInterval(id);
  }, [total, paused]);

  return (
    <section
      className="carrossel"
      aria-roledescription="carrossel"
      aria-label="Destaques da loja"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="carrossel-trilho" style={{ transform: `translateX(-${index * 100}%)` }}>
        {banners.map((b, i) => (
          <article
            key={i}
            className={b.image ? 'banner banner-com-foto' : 'banner'}
            aria-roledescription="slide"
            aria-label={`${i + 1} de ${total}`}
            aria-hidden={i !== index}
            inert={i !== index ? true : undefined}
          >
            {b.image && <img src={imageUrl(b.image.url, 1600)} alt={b.image.alt} loading={i === 0 ? 'eager' : 'lazy'} fetchPriority={i === 0 ? 'high' : undefined} />}
            <div className="banner-texto">
              <h2>{b.title}</h2>
              {b.subtitle && <p>{b.subtitle}</p>}
              {b.href && <Link href={b.href} className="botao botao-sinal">{b.cta}</Link>}
            </div>
          </article>
        ))}
      </div>
      {total > 1 && (
        <div className="carrossel-controles">
          <button type="button" className="carrossel-seta" aria-label="Banner anterior" onClick={() => setIndex((index - 1 + total) % total)}>‹</button>
          {banners.map((_, i) => (
            <button
              key={i}
              type="button"
              className={i === index ? 'ponto-banner ativo' : 'ponto-banner'}
              aria-label={`Ir para o banner ${i + 1}`}
              aria-current={i === index ? 'true' : undefined}
              onClick={() => setIndex(i)}
            />
          ))}
          <button type="button" className="carrossel-seta" aria-label="Próximo banner" onClick={() => setIndex((index + 1) % total)}>›</button>
        </div>
      )}
    </section>
  );
}
