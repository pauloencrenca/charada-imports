// "Como comprar": o fluxo real de hoje (vitrine → tamanho → WhatsApp → envio pelos Correios).
export default function HowToBuy() {
  return (
    <ol className="passos">
      <li><span className="passo-num">1</span><strong>Escolha o modelo</strong><p>Navegue pela vitrine e abra o tênis que você curtiu.</p></li>
      <li><span className="passo-num">2</span><strong>Selecione o tamanho</strong><p>Só aparecem para escolha os tamanhos com estoque.</p></li>
      <li><span className="passo-num">3</span><strong>Chame no WhatsApp</strong><p>A mensagem já vai com o modelo e o tamanho. É só confirmar e finalizar.</p></li>
      <li><span className="passo-num">4</span><strong>Receba em casa</strong><p>Enviamos para todo o Brasil pelos Correios.</p></li>
    </ol>
  );
}
