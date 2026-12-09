import { Link } from "@tanstack/react-router";
import { Minus, Plus, X } from "lucide-react";
import { createFileRoute } from "@tanstack/react-router";
import { Image } from "@/components/ui/image";
import SiteShell from "@/components/site/SiteShell";
import { useCart } from "@/lib/shop-store";
import { brl, formatSize, productImage, STORE } from "@/lib/store";

export const Route = createFileRoute("/carrinho")({
  head: () => ({ meta: [{ title: "Sacola — Charada Imports" }] }),
  component: CartPage,
});

function CartPage() {
  const { items, setQty, removeItem, subtotal } = useCart();

  return (
    <SiteShell>
      <section className="shell pt-10 lg:pt-14">
        <p className="label-mono text-primary">Sacola</p>
        <h1 className="mt-3 font-display text-[clamp(2rem,4.6vw,3.4rem)] font-bold uppercase">
          Seu pedido
        </h1>
      </section>

      <section className="shell py-8">
        {items.length === 0 ? (
          <div className="flex flex-col items-start gap-4 border border-white/10 px-6 py-16">
            <p className="font-display text-2xl font-semibold uppercase">Sacola vazia</p>
            <p className="max-w-md text-sm text-muted-foreground">
              Escolha um par no catálogo para começar. O estoque é por tamanho, então o número que
              aparece disponível existe de verdade.
            </p>
            <Link to="/produtos" className="label-mono bg-primary px-6 py-3 text-primary-foreground">
              Ver catálogo
            </Link>
          </div>
        ) : (
          <div className="grid gap-10 lg:grid-cols-12">
            <ul className="divide-y divide-white/10 border-y border-white/10 lg:col-span-7">
              {items.map((item) => (
                <li key={item.key} className="flex gap-4 py-5">
                  <div className="h-32 w-24 shrink-0 overflow-hidden bg-card">
                    <Image src={productImage(item)} alt={item.name} className="h-full w-full" fittingType="fill" />
                  </div>
                  <div className="flex flex-1 flex-col">
                    <span className="label-mono text-muted-foreground">{item.brand_name}</span>
                    <Link to="/produto/$slug" params={{ slug: item.slug }} className="mt-1.5 font-display text-base font-medium leading-tight hover:text-primary">
                      {item.name}
                    </Link>
                    <span className="label-mono mt-1.5 text-muted-foreground">Tamanho {formatSize(item.size)}</span>
                    <div className="mt-auto flex items-center justify-between pt-3">
                      <div className="flex items-center border border-white/15">
                        <button onClick={() => setQty(item.key, item.qty - 1)} aria-label="Diminuir" className="p-2 text-white/70 hover:text-primary">
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-8 text-center font-mono text-sm">{item.qty}</span>
                        <button onClick={() => setQty(item.key, item.qty + 1)} aria-label="Aumentar" className="p-2 text-white/70 hover:text-primary">
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="text-sm font-medium">{brl(item.price_cents * item.qty)}</span>
                    </div>
                  </div>
                  <button onClick={() => removeItem(item.key)} aria-label="Remover item" className="self-start p-1 text-muted-foreground hover:text-destructive">
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>

            <aside className="lg:col-span-5">
              <div className="border border-white/10 p-6 lg:sticky lg:top-28">
                <p className="label-mono text-primary">Resumo</p>
                <div className="mt-4 flex items-baseline justify-between">
                  <span className="text-sm text-white/70">Subtotal</span>
                  <span className="font-display text-2xl font-semibold">{brl(subtotal)}</span>
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  {subtotal >= STORE.freeShippingFrom
                    ? "Frete grátis liberado para este pedido."
                    : `Faltam ${brl(STORE.freeShippingFrom - subtotal)} para o frete grátis.`}
                </p>
                <Link to="/finalizar-compra" className="label-mono mt-6 flex items-center justify-center bg-primary px-6 py-4 text-primary-foreground">
                  Finalizar compra
                </Link>
                <Link to="/produtos" className="label-mono mt-3 block text-center text-muted-foreground hover:text-white">
                  Continuar comprando
                </Link>
              </div>
            </aside>
          </div>
        )}
      </section>
    </SiteShell>
  );
}