// "Como comprar": vitrine → tamanho → sacola → pagamento → envio pelos Correios.
export default function HowToBuy() {
  return (
    <ol className="passos">
      <li><span className="passo-num">1</span><strong>Escolha o modelo</strong><p>Navegue pela vitrine e abra o tênis que você curtiu.</p></li>
      <li><span className="passo-num">2</span><strong>Selecione o tamanho</strong><p>Só os tamanhos com estoque podem ser escolhidos. Depois é só pôr na sacola.</p></li>
      <li><span className="passo-num">3</span><strong>Pague com Pix ou cartão</strong><p>Finalize a compra com o frete calculado para o seu CEP.</p></li>
      <li><span className="passo-num">4</span><strong>Receba em casa</strong><p>Enviamos para todo o Brasil pelos Correios.</p></li>
    </ol>
  );
}
