'use client';
import { usePathname } from 'next/navigation';
import { whatsappUrl, GENERIC_MESSAGE } from '../lib/whatsapp';
import WhatsAppIcon from './WhatsAppIcon';

// Fica fora das telas de compra: no celular cobriria campos do formulário (o suporte segue no rodapé).
export default function WhatsAppFloat() {
  const path = usePathname();
  if (/^\/(finalizar-compra|carrinho|pedido)/.test(path)) return null;
  return (
    <a href={whatsappUrl(GENERIC_MESSAGE)} target="_blank" rel="noopener noreferrer" className={path.startsWith('/produto/') ? 'whats-flutuante subir' : 'whats-flutuante'} aria-label="Falar com a Charada no WhatsApp">
      <WhatsAppIcon size={28} />
    </a>
  );
}
