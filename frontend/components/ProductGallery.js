'use client';
// Galeria da página de produto: troca por miniatura, setas, teclado (← →) e deslizar no celular.
// Com uma foto só (ou sem foto real), não mostra controles.
import { useRef, useState } from 'react';
import ProductImage from './ProductImage';

export default function ProductGallery({ images, badge }) {
  const [index, setIndex] = useState(0);
  const touchX = useRef(null);
  const many = images.length > 1;
  const go = (delta) => setIndex((i) => (i + delta + images.length) % images.length);
  const current = images[index];

  // Zoom acompanha o cursor (só em desktop, pelo CSS).
  const zoomAt = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--zx', `${((e.clientX - r.left) / r.width) * 100}%`);
    e.currentTarget.style.setProperty('--zy', `${((e.clientY - r.top) / r.height) * 100}%`);
  };

  return (
    <div className="galeria" role={many ? 'region' : undefined} aria-roledescription={many ? 'galeria' : undefined} aria-label={many ? 'Fotos do produto' : undefined}>
      <div
        className={`galeria-principal${current?.url ? ' com-zoom' : ''}`}
        tabIndex={many ? 0 : undefined}
        onKeyDown={many ? (e) => { if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1); } : undefined}
        onTouchStart={many ? (e) => { touchX.current = e.touches[0].clientX; } : undefined}
        onTouchEnd={many ? (e) => {
          const dx = e.changedTouches[0].clientX - (touchX.current ?? 0);
          if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
          touchX.current = null;
        } : undefined}
        onMouseMove={current?.url ? zoomAt : undefined}
      >
        {/* key: remonta a foto a cada troca para tocar o fade */}
        <div key={index} className="galeria-foto"><ProductImage image={current} eager={index === 0} width={1200} /></div>
        {badge}
        {many && (
          <>
            <button type="button" className="galeria-seta galeria-anterior" aria-label="Foto anterior" onClick={() => go(-1)}>‹</button>
            <button type="button" className="galeria-seta galeria-proxima" aria-label="Próxima foto" onClick={() => go(1)}>›</button>
            <p className="sr-only" aria-live="polite">Foto {index + 1} de {images.length}</p>
          </>
        )}
      </div>
      {many && (
        <div className="miniaturas">
          {images.map((img, i) => (
            <button key={i} type="button" className="miniatura" aria-label={`Ver foto ${i + 1}`} aria-current={i === index} onClick={() => setIndex(i)}>
              <ProductImage image={img} tint={i} width={200} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
