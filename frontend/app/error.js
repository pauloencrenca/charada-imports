'use client';
import WhatsAppNotice from '../components/WhatsAppNotice';

export default function Erro({ reset }) {
  return (
    <div className="aviso">
      <WhatsAppNotice
        title="Loja indisponível no momento"
        text="Não conseguimos carregar esta página agora. Tente de novo em instantes ou faça seu pedido pelo WhatsApp."
      />
      <button type="button" className="botao botao-contorno" onClick={() => reset()}>Tentar de novo</button>
    </div>
  );
}
