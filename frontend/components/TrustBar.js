import Link from 'next/link';

const icone = {
  envio: <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 100-4 2 2 0 000 4zM17 19a2 2 0 100-4 2 2 0 000 4z" />,
  cartao: <path d="M3 6h18v12H3zM3 10h18M7 15h4" />,
  seguro: <path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6zM8.5 12l2.5 2.5 4.5-5" />,
  nota: <path d="M6 3h9l3 3v15H6zM9 9h6M9 13h6M9 17h4" />,
  pix: <path d="M12 3l9 9-9 9-9-9zM8 12h8" />,
  troca: <path d="M4 9h13l-3-3M20 15H7l3 3" />,
};

// Faixa de garantias da vitrine. Cada promessa aqui precisa valer na loja (ver /ajuda).
export default function TrustBar() {
  const itens = [
    ['envio', 'Frete grátis acima de R$ 499', 'Envio em até 24h úteis', '/ajuda#envio'],
    ['pix', '5% off no Pix', 'Ou 3x sem juros no cartão', '/ajuda#pagamento'],
    ['nota', 'Nota fiscal e garantia', 'Em todo pedido', '/ajuda#garantia'],
    ['troca', 'Primeira troca grátis', 'De numeração, por nossa conta', '/ajuda#trocas'],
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
