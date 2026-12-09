import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Heart, ShoppingBag } from "lucide-react";
import { useCart, useFavorites } from "@/lib/shop-store";
import { brl, discountPercent, formatSize, productImage, salePrice } from "@/lib/store";
import { Image } from "@/components/ui/image";

export default function ProductCard({ product, priority = false }) {
  const { addItem } = useCart();
  const { has, toggle } = useFavorites();
  const [quickAdd, setQuickAdd] = useState(false);
  const price = salePrice(product);
  const off = discountPercent(product);
  const sizes = product.sizes || [];

  return (
    <article className="group relative flex flex-col">
      <div className="relative overflow-hidden bg-card">
        <Link to="/produto/$slug" params={{ slug: product.slug }} className="block">
          <div className="relative aspect-[4/5] w-full">
            <Image
              src={productImage(product)}
              alt={product.image_alt || product.name}
              className="h-full w-full transition-transform duration-700 ease-out group-hover:scale-[1.04]"
              fittingType="fill"
              priority={priority}
            />
          </div>
        </Link>

        <div className="pointer-events-none absolute left-0 top-0 flex flex-col gap-1 p-3">
          {off > 0 && (
            <span className="label-mono bg-primary px-2 py-1.5 text-primary-foreground">-{off}%</span>
          )}
          {sizes.every((s) => s.stock <= 0) && (
            <span className="label-mono bg-background/85 px-2 py-1.5 text-white/70">Esgotado</span>
          )}
        </div>

        <button
          onClick={() => toggle(product.slug)}
          aria-label={has(product.slug) ? "Remover dos favoritos" : "Salvar nos favoritos"}
          aria-pressed={has(product.slug)}
          className="absolute right-2 top-2 p-2 text-white/70 transition-colors hover:text-primary"
        >
          <Heart className={`h-4 w-4 ${has(product.slug) ? "fill-primary text-primary" : ""}`} />
        </button>

        {sizes.some((s) => s.stock > 0) && (
          <div className="absolute inset-x-0 bottom-0 translate-y-full border-t border-white/10 bg-background/95 px-2 py-2 transition-transform duration-300 ease-out group-hover:translate-y-0 group-focus-within:translate-y-0">
            <div className="flex items-center justify-between px-1 pb-1.5">
              <span className="label-mono text-muted-foreground">Quick add</span>
              <ShoppingBag className="h-3 w-3 text-primary" />
            </div>
            <div className="flex flex-wrap gap-1">
              {sizes
                .filter((s) => s.stock > 0)
                .map((s) => (
                  <button
                    key={s.size}
                    onClick={() => addItem(product, s.size)}
                    className="min-w-8 border border-white/15 px-1.5 py-1 font-mono text-[11px] text-white/80 transition-colors hover:border-primary hover:text-primary"
                  >
                    {formatSize(s.size)}
                  </button>
                ))}
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col pt-3">
        <div className="flex items-center justify-between gap-2">
          <span className="label-mono text-muted-foreground">{product.brand_name}</span>
          <span className="label-mono text-muted-foreground">{product.category_name}</span>
        </div>
        <Link to="/produto/$slug" params={{ slug: product.slug }} className="mt-1.5">
          <h3 className="font-display text-[15px] font-medium leading-snug text-white transition-colors hover:text-primary">
            {product.name}
          </h3>
        </Link>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-base font-semibold text-primary">{brl(price)}</span>
          {off > 0 && <span className="text-xs text-muted-foreground line-through">{brl(product.price_cents)}</span>}
        </div>
        <span className="label-mono mt-1 text-muted-foreground">
          {sizes.some((s) => s.stock > 0)
            ? `${sizes.filter((s) => s.stock > 0).length} tamanhos disponíveis`
            : "Sem estoque"}
        </span>
      </div>
    </article>
  );
}