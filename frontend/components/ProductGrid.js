import Link from 'next/link';
import ProductImage from './ProductImage';
import Price from './Price';
import { discountLabel } from '../lib/catalog';
import FavoriteButton from './FavoriteButton';
import QuickAdd from './QuickAdd';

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
            <p className="cartao-marca"><span>{p.brand.name}</span>{p.category && <span>{p.category.name}</span>}</p>
            <h3 className="cartao-nome">{p.name}</h3>
            <Price product={p} />
            <p className="cartao-tamanhos" title={p.availableSizes?.length ? `Tamanhos: ${p.availableSizes.map(sizeLabel).join(', ')}` : undefined}>
              {p.available && p.availableSizes?.length > 0
                ? `${p.availableSizes.length} ${p.availableSizes.length === 1 ? 'tamanho disponível' : 'tamanhos disponíveis'}`
                : 'Sem estoque'}
            </p>
          </Link>
          <FavoriteButton slug={p.slug} name={p.name} />
          {p.available && <QuickAdd slug={p.slug} name={p.name} />}
        </li>
      ))}
    </ul>
  );
}
