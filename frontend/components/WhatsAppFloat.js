import { whatsappUrl, GENERIC_MESSAGE } from '../lib/whatsapp';
import WhatsAppIcon from './WhatsAppIcon';

export default function WhatsAppFloat() {
  return (
    <a href={whatsappUrl(GENERIC_MESSAGE)} target="_blank" rel="noopener noreferrer" className="whats-flutuante" aria-label="Falar com a Charada no WhatsApp">
      <WhatsAppIcon size={28} />
    </a>
  );
}
