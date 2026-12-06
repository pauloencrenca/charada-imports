'use client';
import { useEffect, useRef, useState } from 'react';

// Menu de categorias numa linha só. Se não couber: setas ‹ › nas pontas e a roda do mouse rola de lado.
export default function MenuRolagem({ children }) {
  const lista = useRef(null);
  const [lados, setLados] = useState({ esquerda: false, direita: false });

  useEffect(() => {
    const ul = lista.current;
    const medir = () => setLados({ esquerda: ul.scrollLeft > 2, direita: ul.scrollLeft + ul.clientWidth < ul.scrollWidth - 2 });
    // Roda do mouse (vertical) vira rolagem lateral, só quando há o que rolar.
    const roda = (e) => {
      if (ul.scrollWidth <= ul.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      ul.scrollLeft += e.deltaY;
    };
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(ul);
    ul.addEventListener('scroll', medir, { passive: true });
    ul.addEventListener('wheel', roda, { passive: false });
    return () => { obs.disconnect(); ul.removeEventListener('scroll', medir); ul.removeEventListener('wheel', roda); };
  }, []);

  const rolar = (sentido) => lista.current.scrollBy({ left: sentido * lista.current.clientWidth * 0.7, behavior: 'smooth' });
  return (
    <nav aria-label="Categorias" className="menu">
      {lados.esquerda && <button type="button" className="menu-seta menu-seta-esq" onClick={() => rolar(-1)} aria-label="Ver categorias anteriores">‹</button>}
      <ul ref={lista}>{children}</ul>
      {lados.direita && <button type="button" className="menu-seta menu-seta-dir" onClick={() => rolar(1)} aria-label="Ver mais categorias">›</button>}
    </nav>
  );
}
