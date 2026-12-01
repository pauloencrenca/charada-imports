import Link from 'next/link';
import ProductImage from './ProductImage';
import Price from './Price';
import { discountLabel } from '../lib/catalog';

export default function ProductGrid({ products, badge }) {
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
              ) : (
                badge && <span className="selo selo-escuro">{badge}</span>
              )}
            </div>
            <p className="cartao-marca">{p.brand.name}</p>
            <h3 className="cartao-nome">{p.name}</h3>
            <Price product={p} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
