import Link from 'next/link';

const icone = {
  envio: <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 100-4 2 2 0 000 4zM17 19a2 2 0 100-4 2 2 0 000 4z" />,
  cartao: <path d="M3 6h18v12H3zM3 10h18M7 15h4" />,
  seguro: <path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6zM8.5 12l2.5 2.5 4.5-5" />,
  troca: <path d="M4 9h13l-3-3M20 15H7l3 3" />,
};

// Faixa de garantias da vitrine: só o que a loja realmente oferece.
export default function TrustBar({ installments }) {
  const itens = [
    ['envio', 'Envio para todo o Brasil', 'Pelos Correios, com rastreio', '/ajuda#envio'],
    ['cartao', 'Pix ou cartão', installments > 1 ? `Em até ${installments}x no cartão` : 'Pague como preferir', '/ajuda#pagamento'],
    ['seguro', 'Compra segura', 'Pagamento pelo Mercado Pago', '/ajuda#pagamento'],
    ['troca', '7 dias para desistir', 'Direito garantido pelo CDC', '/ajuda#trocas'],
  ];
  return (
    <ul className="vantagens revelar">
      {itens.map(([k, titulo, texto, href]) => (
        <li key={k}>
          <Link href={href}>
            <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{icone[k]}</svg>
            <span><strong>{titulo}</strong><small>{texto}</small></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
