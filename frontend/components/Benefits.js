import { whatsappUrl, WHATSAPP_LABEL, GENERIC_MESSAGE } from '../lib/whatsapp';
import WhatsAppIcon from './WhatsAppIcon';

const icon = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, width: 26, viewBox: '0 0 24 24', 'aria-hidden': 'true' };

// Só afirmações confirmadas pela loja: loja on-line, envio pelos Correios, pagamento pelo site e atendimento pelo WhatsApp.
export default function Benefits() {
  return (
    <ul className="beneficios">
      <li><svg {...icon}><path d="M4 7h16l-1.5 12h-13z" /><path d="M9 7V5a3 3 0 016 0v2" /></svg><div><strong>Fonte dos Tênis</strong><p>Loja on-line</p></div></li>
      <li><svg {...icon}><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7" /><circle cx="7" cy="18" r="1.8" /><circle cx="17" cy="18" r="1.8" /></svg><div><strong>Envio para todo o Brasil</strong><p>Pelos Correios</p></div></li>
      <li><svg {...icon}><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M3 10h18" /></svg><div><strong>Pix ou cartão</strong><p>Pagamento pelo Mercado Pago</p></div></li>
      <li><WhatsAppIcon size={26} /><div><strong>Atendimento pelo WhatsApp</strong><p><a href={whatsappUrl(GENERIC_MESSAGE)} target="_blank" rel="noopener noreferrer">{WHATSAPP_LABEL}</a></p></div></li>
    </ul>
  );
}
