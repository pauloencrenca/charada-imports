// WhatsApp da loja. Pode ser usado em componentes de servidor e de navegador
// (variáveis NEXT_PUBLIC_ entram no código do navegador no build).
const NUMBER = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? '5511996591737').replace(/\D/g, '');

export const whatsappUrl = (text) => `https://wa.me/${NUMBER}${text ? `?text=${encodeURIComponent(text)}` : ''}`;

// 5511996591737 -> "+55 11 99659-1737" (outros formatos aparecem como vieram)
export const WHATSAPP_LABEL = /^55\d{10,11}$/.test(NUMBER)
  ? `+55 ${NUMBER.slice(2, 4)} ${NUMBER.slice(4, -4)}-${NUMBER.slice(-4)}`
  : `+${NUMBER}`;

export const GENERIC_MESSAGE = 'Olá, Charada! Vim pelo site e quero consultar os modelos disponíveis.';
