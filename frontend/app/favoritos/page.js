'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { readFavorites, onFavoritesChange } from '../../lib/favoritos';
import { shopApi } from '../../lib/shop';
import ProductGrid from '../../components/ProductGrid';

export default function Favoritos() {
  const [products, setProducts] = useState(null);
  useEffect(() => {
    let vivo = true;
    const load = async () => {
      const slugs = readFavorites();
      // Produto que saiu do catálogo some da lista sem erro.
      const found = await Promise.all(slugs.map((s) => shopApi(`/catalog/products/${s}`).catch(() => null)));
      if (vivo) setProducts(found.filter(Boolean).map((p) => ({ ...p, image: p.images?.[0] ?? null, availableSizes: p.variants?.filter((v) => v.available).map((v) => v.size) })));
    };
    load();
    const off = onFavoritesChange(load);
    return () => { vivo = false; off(); };
  }, []);

  return (
    <>
      <h1 className="titulo-pagina">Meus favoritos</h1>
      {products === null ? (
        <p className="muted">Carregando…</p>
      ) : products.length === 0 ? (
        <div className="vazio">
          <p>Você ainda não salvou nenhum modelo. Toque no coração de um tênis para guardar aqui.</p>
          <Link href="/produtos" className="botao botao-sinal">Ver os tênis</Link>
        </div>
      ) : (
        <>
          <p className="muted barra-lista">{products.length} {products.length === 1 ? 'modelo salvo' : 'modelos salvos'} neste aparelho</p>
          <ProductGrid products={products} />
        </>
      )}
    </>
  );
}
