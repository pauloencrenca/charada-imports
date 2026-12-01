// Faixa correndo com as frases da loja (só CSS). O texto repetido fica escondido de leitores de tela.
const FRASES = ['Fonte dos Tênis', 'Enviamos para todo o Brasil', 'Pelos Correios', 'Pedidos pelo WhatsApp', 'Loja on-line'];

export default function Marquee() {
  const linha = FRASES.map((f) => <span key={f}>{f}<i aria-hidden="true">✦</i></span>);
  return (
    <div className="faixa-corrida">
      <p className="sr-only">{FRASES.join(', ')}.</p>
      <div className="faixa-corrida-trilho" aria-hidden="true">{linha}{linha}</div>
    </div>
  );
}
