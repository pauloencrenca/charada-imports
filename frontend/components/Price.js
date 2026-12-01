import { brl } from '../lib/catalog';

export default function Price({ product, large = false }) {
  const { priceCents, salePriceCents } = product;
  return (
    <p className={large ? 'preco preco-grande' : 'preco'}>
      {salePriceCents ? (
        <>
          <s className="preco-antigo" aria-label={`De ${brl(priceCents)}`}>{brl(priceCents)}</s>{' '}
          <strong aria-label={`Por ${brl(salePriceCents)}`}>{brl(salePriceCents)}</strong>
        </>
      ) : (
        <strong>{brl(priceCents)}</strong>
      )}
    </p>
  );
}
