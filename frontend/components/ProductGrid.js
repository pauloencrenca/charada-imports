import Link from 'next/link';
import ProductImage from './ProductImage';
import Price from './Price';
import { discountLabel } from '../lib/catalog';
import FavoriteButton from './FavoriteButton';

const sizeLabel = (size) => String(size).replace('.', ',');

export default function ProductGrid({ products }) {
  return (
    <ul className="grade">
      {products.map((p, i) => (
        <li key={p.slug} className="cartao">
          <Link href={`/produto/${p.slug}`}>
            <div className="cartao-foto">
              <ProductImage image={p.image} tint={i} />
              {!p.available ? (
                <span className="selo selo-esgotado">Esgotado</span>
              ) : p.salePriceCents ? (
                <span className="selo">{discountLabel(p)}</span>
              ) : null}
              <span className="cartao-ver" aria-hidden="true">Ver produto →</span>
            </div>
            <p className="cartao-marca">{p.brand.name}</p>
            <h3 className="cartao-nome">{p.name}</h3>
            <Price product={p} />
            {p.available && p.availableSizes?.length > 0 && (
              <p className="cartao-tamanhos" aria-label={`Tamanhos disponíveis: ${p.availableSizes.map(sizeLabel).join(', ')}`}>
                {p.availableSizes.slice(0, 6).map(sizeLabel).join(' · ')}{p.availableSizes.length > 6 ? ' …' : ''}
              </p>
            )}
          </Link>
          <FavoriteButton slug={p.slug} name={p.name} />
        </li>
      ))}
    </ul>
  );
}
