import { useEffect } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Minus, Plus, X } from "lucide-react";
import { Image } from "@/components/ui/image";
import { useCart } from "@/lib/shop-store";
import { brl, formatSize, productImage, STORE } from "@/lib/store";

export default function CartDrawer() {
  const { items, isCartOpen, closeCart, setQty, removeItem, subtotal } = useCart();
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  useEffect(() => {
    closeCart();
  }, [pathname, closeCart]);

  if (!isCartOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button aria-label="Fechar sacola" onClick={closeCart} className="absolute inset-0 bg-black/75 backdrop-blur-sm" />
      <aside className="relative flex h-full w-full max-w-md flex-col border-l border-white/10 bg-background">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <span className="label-mono">Sacola · {items.length}</span>
          <button onClick={closeCart} aria-label="Fechar sacola" className="p-1 text-white/70 hover:text-primary">
            <X className="h-5 w-5" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
            <p className="font-display text-2xl font-semibold uppercase">Sacola vazia</p>
            <p className="text-sm text-muted-foreground">Escolha seu par no catálogo e ele aparece aqui.</p>
            <Link
              to="/produtos"
              onClick={closeCart}
              className="label-mono bg-primary px-6 py-3 text-primary-foreground"
            >
              Ver catálogo
            </Link>
          </div>
        ) : (
          <ul className="flex-1 divide-y divide-white/10 overflow-y-auto">
            {items.map((item) => (
              <li key={item.key} className="flex gap-4 px-5 py-4">
                <div className="h-24 w-20 shrink-0 overflow-hidden bg-card">
                  <Image src={productImage(item)} alt={item.name} className="h-full w-full" fittingType="fill" />
                </div>
                <div className="flex flex-1 flex-col">
                  <span className="label-mono text-muted-foreground">{item.brand_name}</span>
                  <span className="mt-1 text-sm leading-tight">{item.name}</span>
                  <span className="label-mono mt-1 text-muted-foreground">Tam. {formatSize(item.size)}</span>
                  <div className="mt-auto flex items-center justify-between pt-2">
                    <div className="flex items-center border border-white/15">
                      <button onClick={() => setQty(item.key, item.qty - 1)} aria-label="Diminuir" className="p-1.5 text-white/70 hover:text-primary">
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-7 text-center font-mono text-xs">{item.qty}</span>
                      <button onClick={() => setQty(item.key, item.qty + 1)} aria-label="Aumentar" className="p-1.5 text-white/70 hover:text-primary">
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <span className="text-sm font-medium">{brl(item.price_cents * item.qty)}</span>
                  </div>
                </div>
                <button onClick={() => removeItem(item.key)} aria-label="Remover" className="self-start p-1 text-muted-foreground hover:text-destructive">
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {items.length > 0 && (
          <div className="border-t border-white/10 px-5 py-5">
            <div className="flex items-baseline justify-between">
              <span className="label-mono text-muted-foreground">Subtotal</span>
              <span className="font-display text-2xl font-semibold">{brl(subtotal)}</span>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {subtotal >= STORE.freeShippingFrom
                ? "Frete grátis liberado para este pedido."
                : `Faltam ${brl(STORE.freeShippingFrom - subtotal)} para o frete grátis.`}
            </p>
            <Link
              to="/finalizar-compra"
              onClick={closeCart}
              className="label-mono mt-4 flex items-center justify-center bg-primary px-6 py-4 text-primary-foreground"
            >
              Finalizar compra
            </Link>
            <button onClick={closeCart} className="label-mono mt-3 w-full text-center text-muted-foreground hover:text-white">
              Continuar comprando
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}