import Link from 'next/link';
import { whatsappUrl, GENERIC_MESSAGE, WHATSAPP_LABEL } from '../../lib/whatsapp';
import HowToBuy from '../../components/HowToBuy';

// Dinâmica para ler SITE_URL e ALLOW_INDEXING da hospedagem (no build ficaria noindex e canonical de localhost).
export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Ajuda',
  description: 'Como comprar, envio, pagamento, trocas e devoluções e tabela de medidas da Charada Imports.',
  alternates: { canonical: '/ajuda' },
};

// Numeração brasileira x comprimento do pé (aproximado; varia um pouco por marca e modelo).
const MEDIDAS = [[34, 22.5], [35, 23], [36, 23.5], [37, 24.5], [38, 25], [39, 25.5], [40, 26.5], [41, 27], [42, 27.5], [43, 28.5], [44, 29]];
const cm = (n) => n.toFixed(1).replace('.', ',');

export default function Ajuda() {
  const whats = <a href={whatsappUrl(GENERIC_MESSAGE)} target="_blank" rel="noopener noreferrer">WhatsApp {WHATSAPP_LABEL}</a>;
  return (
    <div className="ajuda">
      <h1 className="titulo-pagina">Central de ajuda</h1>
      <nav aria-label="Assuntos" className="ordenar ajuda-atalhos">
        <a href="#comprar">Como comprar</a>
        <a href="#envio">Envio e prazo</a>
        <a href="#pagamento">Pagamento</a>
        <a href="#trocas">Trocas e devoluções</a>
        <a href="#garantia">Nota fiscal e garantia</a>
        <a href="#medidas">Tabela de medidas</a>
        <a href="#contato">Atendimento</a>
      </nav>

      <section id="comprar" className="secao">
        <h2 className="titulo-secao">Como comprar</h2>
        <HowToBuy />
      </section>

      <section id="envio" className="secao ajuda-texto">
        <h2 className="titulo-secao">Envio e prazo</h2>
        <p>Postamos em até 24h úteis depois da confirmação do pagamento, pelos Correios, para todo o Brasil. Com R$ 499 ou mais em produtos, a opção de frete mais barata sai grátis.</p>
        <p>O valor e o prazo do frete aparecem na página do produto (em “Calcular frete e prazo”) e de novo na finalização da compra, já para o seu CEP.</p>
        <p>O prazo conta em dias úteis a partir da confirmação do pagamento. Depois do pagamento, você acompanha o pedido pelo link que aparece ao finalizar a compra.</p>
      </section>

      <section id="pagamento" className="secao ajuda-texto">
        <h2 className="titulo-secao">Pagamento</h2>
        <p>No Pix você ganha 5% de desconto sobre os produtos. No cartão de crédito, parcele em até 3x sem juros. Os dois são processados pelo Mercado Pago. Os dados do cartão vão direto para o Mercado Pago e nunca passam pela loja.</p>
        <p>No Pix, o pedido fica reservado enquanto o código estiver válido. No cartão, o número de parcelas aparece na finalização da compra.</p>
      </section>

      <section id="trocas" className="secao ajuda-texto">
        <h2 className="titulo-secao">Trocas e devoluções</h2>
        <p>Pelo Código de Defesa do Consumidor (art. 49), você pode desistir da compra em até 7 dias corridos depois de receber o produto, e o valor pago é devolvido.</p>
        <p>A primeira troca de numeração é grátis: a gente paga o envio de volta e o do novo par. O tênis precisa voltar sem uso, na caixa original. Para trocar de tamanho ou devolver, chame no {whats} com o código do pedido que a gente explica o envio.</p>
      </section>

      <section id="garantia" className="secao ajuda-texto">
        <h2 className="titulo-secao">Nota fiscal e garantia</h2>
        <p>Todo pedido sai com nota fiscal e garantia contra defeito de fabricação. Se notar algum problema, chame no {whats} com o código do pedido e fotos do defeito.</p>
      </section>

      <section id="medidas" className="secao ajuda-texto">
        <h2 className="titulo-secao">Tabela de medidas</h2>
        <p>Meça o pé do calcanhar até a ponta do dedo maior, de pé, no fim do dia. Ficou entre dois números? Escolha o maior.</p>
        <table className="tabela-medidas">
          <caption className="sr-only">Numeração brasileira e comprimento do pé</caption>
          <thead><tr><th scope="col">Numeração (BR)</th><th scope="col">Comprimento do pé</th></tr></thead>
          <tbody>{MEDIDAS.map(([n, c]) => <tr key={n}><td>{n}</td><td>{cm(c)} cm</td></tr>)}</tbody>
        </table>
        <p className="muted">Medidas aproximadas: podem variar um pouco entre marcas e modelos. Na dúvida, pergunte no {whats}.</p>
      </section>

      <section id="contato" className="secao ajuda-texto">
        <h2 className="titulo-secao">Atendimento</h2>
        <p>Dúvida sobre modelo, tamanho ou pedido? Fale com a gente pelo {whats}.</p>
        <p><Link href="/produtos" className="botao botao-sinal">Ver os tênis</Link></p>
      </section>
    </div>
  );
}
