import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import SiteShell from "@/components/site/SiteShell";
import ProductCard from "@/components/site/ProductCard";
import { getProductsBySlugs } from "@/lib/server-fns";
import { useFavorites } from "@/lib/shop-store";

export const Route = createFileRoute("/favoritos")({
  head: () => ({ meta: [{ title: "Favoritos — Charada Imports" }] }),
  component: FavoritesPage,
});

function FavoritesPage() {
  const { slugs } = useFavorites();
  const load = useServerFn(getProductsBySlugs);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    load({ data: { slugs } })
      .then((items) => {
        if (active) setProducts(items);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slugs, load]);

  return (
    <SiteShell>
      <section className="shell pt-10 lg:pt-14">
        <p className="label-mono text-primary">Favoritos</p>
        <h1 className="mt-3 font-display text-[clamp(2rem,4.6vw,3.4rem)] font-bold uppercase">
          Seus pares salvos
        </h1>
      </section>

      <section className="shell py-8">
        {loading ? (
          <div className="h-1 w-full overflow-hidden bg-white/10">
            <div className="h-full w-1/3 animate-scan bg-primary" />
          </div>
        ) : products.length === 0 ? (
          <div className="flex flex-col items-start gap-4 border border-white/10 px-6 py-16">
            <p className="font-display text-2xl font-semibold uppercase">Nada salvo ainda</p>
            <p className="max-w-md text-sm text-muted-foreground">
              Toque no coração de qualquer tênis do catálogo para guardar aqui.
            </p>
            <Link to="/produtos" className="label-mono bg-primary px-6 py-3 text-primary-foreground">
              Ver catálogo
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-9 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </div>
        )}
      </section>
    </SiteShell>
  );
}