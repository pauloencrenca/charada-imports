import { INSTALLMENTS } from '../lib/catalog';

const icon = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, width: 26, viewBox: '0 0 24 24', 'aria-hidden': 'true' };

export default function Benefits() {
  return (
    <ul className="beneficios">
      <li><svg {...icon}><path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></svg><div><strong>Originais</strong><p>Conferidos antes do envio</p></div></li>
      <li><svg {...icon}><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7" /><circle cx="7" cy="18" r="1.8" /><circle cx="17" cy="18" r="1.8" /></svg><div><strong>Envio para todo o Brasil</strong><p>Frete calculado pelo CEP</p></div></li>
      <li><svg {...icon}><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M3 10h18" /></svg><div><strong>Pix ou cartão</strong><p>Até {INSTALLMENTS}x sem juros</p></div></li>
    </ul>
  );
}
