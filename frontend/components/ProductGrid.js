import Link from 'next/link';
import ProductImage from './ProductImage';
import Price from './Price';

export default function ProductGrid({ products }) {
  return (
    <ul className="grade">
      {products.map((p) => (
        <li key={p.slug} className="cartao">
          <Link href={`/produto/${p.slug}`}>
            <div className="cartao-foto">
              <ProductImage image={p.image} />
              {p.salePriceCents && <span className="selo">Oferta</span>}
              {!p.available && <span className="selo selo-esgotado">Esgotado</span>}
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
