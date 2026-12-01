import { whatsappUrl, GENERIC_MESSAGE } from '../lib/whatsapp';
import WhatsAppIcon from './WhatsAppIcon';

// Bloco de aviso com saída pelo WhatsApp: loja vazia, busca sem resultado ou catálogo fora do ar.
export default function WhatsAppNotice({ title, text, message = GENERIC_MESSAGE }) {
  return (
    <div className="aviso-whats">
      <h2>{title}</h2>
      {text && <p>{text}</p>}
      <a href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer" className="botao botao-whats">
        <WhatsAppIcon /> Consulte os modelos pelo WhatsApp
      </a>
    </div>
  );
}
