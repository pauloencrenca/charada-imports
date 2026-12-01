import { INSTALLMENTS, WHATSAPP_URL, WHATSAPP_LABEL } from '../lib/catalog';

const icon = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, width: 26, viewBox: '0 0 24 24', 'aria-hidden': 'true' };

export default function Benefits() {
  return (
    <ul className="beneficios">
      <li><svg {...icon}><path d="M12 2l2.5 6.5H21l-5.2 4 2 6.5L12 15l-5.8 4 2-6.5L3 8.5h6.5z" /></svg><div><strong>Fonte dos tênis</strong><p>Loja 100% on-line</p></div></li>
      <li><svg {...icon}><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7" /><circle cx="7" cy="18" r="1.8" /><circle cx="17" cy="18" r="1.8" /></svg><div><strong>Enviamos para todo o Brasil</strong><p>Pelos Correios, frete pelo CEP</p></div></li>
      <li><svg {...icon}><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M3 10h18" /></svg><div><strong>Pix ou cartão</strong><p>Até {INSTALLMENTS}x sem juros</p></div></li>
      <li><svg {...icon}><path d="M4 20l1.3-4A8 8 0 1112 20a8 8 0 01-3.9-1z" /></svg><div><strong>Atendimento no WhatsApp</strong><p><a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">{WHATSAPP_LABEL}</a></p></div></li>
    </ul>
  );
}
