import Link from 'next/link';
import { whatsappUrl, GENERIC_MESSAGE, WHATSAPP_LABEL } from '../../lib/whatsapp';

// Dinâmica para ler SITE_URL e ALLOW_INDEXING da hospedagem (no build ficaria noindex e canonical de localhost).
export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Política de privacidade',
  description: 'Quais dados a Charada Imports usa para entregar o seu pedido, com quem compartilha e como pedir acesso ou exclusão (LGPD).',
  alternates: { canonical: '/privacidade' },
};

// Texto alinhado ao que o sistema faz hoje (checkout, Mercado Pago, frete, CEP e sacola no navegador).
// Se entrar uma ferramenta nova (ex.: Google Analytics, pixel de anúncio, e-mail marketing), atualize esta página.
export default function Privacidade() {
  const whats = <a href={whatsappUrl(GENERIC_MESSAGE)} target="_blank" rel="noopener noreferrer">WhatsApp {WHATSAPP_LABEL}</a>;
  return (
    <div className="privacidade">
      <h1 className="titulo-pagina">Política de privacidade</h1>
      <p className="muted">Como a Charada Imports trata os seus dados pessoais, de acordo com a Lei Geral de Proteção de Dados (Lei 13.709/2018).</p>

      <section className="secao-curta">
        <h2 className="titulo-secao">Quais dados usamos e para quê</h2>
        <ul>
          <li><strong>Para entregar o pedido:</strong> nome, e-mail, telefone, CPF ou CNPJ e endereço de entrega. Usamos para emitir o pedido, enviar pelos Correios ou transportadora e falar com você sobre a compra.</li>
          <li><strong>Para calcular o frete:</strong> o CEP digitado, consultado para preencher o endereço e mostrar preço e prazo.</li>
          <li><strong>Sacola:</strong> os produtos que você escolhe ficam guardados só no seu navegador (armazenamento local), não na loja, até você finalizar a compra.</li>
          <li><strong>Segurança:</strong> registros técnicos de acesso (como endereço IP e horário), guardados para evitar fraude e abuso, como pede o Marco Civil da Internet.</li>
        </ul>
        <p>Não vendemos seus dados e não usamos para propaganda de terceiros.</p>
      </section>

      <section className="secao-curta">
        <h2 className="titulo-secao">Pagamento</h2>
        <p>O pagamento é processado pelo Mercado Pago. Os dados do cartão são digitados direto no sistema do Mercado Pago e nunca passam pela loja nem ficam guardados aqui. Recebemos só a confirmação do pagamento e, no cartão, a bandeira e os 4 últimos números.</p>
      </section>

      <section className="secao-curta">
        <h2 className="titulo-secao">Com quem compartilhamos</h2>
        <ul>
          <li><strong>Mercado Pago:</strong> nome, e-mail, documento e valor, para processar o pagamento.</li>
          <li><strong>Correios e intermediador de frete (Melhor Envio):</strong> CEP, para cotar o frete, e nome e endereço, para a entrega.</li>
          <li><strong>Consulta de CEP (ViaCEP):</strong> só o número do CEP.</li>
          <li><strong>Hospedagem do site e do banco de dados:</strong> guardam as informações em nosso nome.</li>
          <li><strong>Autoridades:</strong> somente quando a lei obrigar.</li>
        </ul>
      </section>

      <section className="secao-curta">
        <h2 className="titulo-secao">Por quanto tempo</h2>
        <p>Os dados do pedido ficam guardados pelo tempo que a lei exige para notas, trocas, garantia e defesa em eventuais reclamações (em geral, 5 anos). Os registros de acesso, por 6 meses. Depois disso, são apagados.</p>
      </section>

      <section className="secao-curta">
        <h2 className="titulo-secao">Seus direitos</h2>
        <p>Você pode pedir a qualquer momento: confirmação de que tratamos seus dados, uma cópia deles, correção, e a exclusão do que não precisarmos guardar por lei. Fale com a gente pelo {whats} informando o e-mail usado na compra; respondemos em até 15 dias.</p>
      </section>

      <section className="secao-curta">
        <h2 className="titulo-secao">Cookies</h2>
        <p>O site não usa cookies de propaganda nem de rastreamento. Só usamos o necessário para o site funcionar, como manter o acesso a uma conta conectada.</p>
      </section>

      <p className="muted">Última atualização: dezembro de 2026. Dúvidas? Veja também a <Link href="/">página inicial</Link> ou fale pelo {whats}.</p>
    </div>
  );
}
