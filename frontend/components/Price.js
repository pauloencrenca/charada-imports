import { brl, INSTALLMENTS } from '../lib/catalog';

export default function Price({ product, large = false }) {
  const { priceCents, salePriceCents } = product;
  const final = salePriceCents ?? priceCents;
  return (
    <div className={large ? 'preco preco-grande' : 'preco'}>
      <p>
        {salePriceCents && <><s className="preco-antigo" aria-label={`De ${brl(priceCents)}`}>{brl(priceCents)}</s>{' '}</>}
        <strong aria-label={salePriceCents ? `Por ${brl(final)}` : undefined}>{brl(final)}</strong>
      </p>
      <p className="parcelas">ou {INSTALLMENTS}x de {brl(Math.ceil(final / INSTALLMENTS))} sem juros</p>
    </div>
  );
}
