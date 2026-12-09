import { useState } from "react";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, BadgeCheck, RotateCcw, Truck } from "lucide-react";
import { Image } from "@/components/ui/image";
import SiteShell from "@/components/site/SiteShell";
import ProductCard from "@/components/site/ProductCard";
import { getProduct } from "@/lib/server-fns";
import { useCart } from "@/lib/shop-store";
import {
  brl,
  discountPercent,
  estimateShipping,
  formatSize,
  installmentLabel,
  productImage,
  salePrice,
} from "@/lib/store";

export const Route = createFileRoute("/produto/$slug")({
  loader: async ({ params }) => {
    const data = await getProduct({ data: { slug: params.slug } });
    if (!data) throw notFound();
    return data;
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.product?.name ?? "Tênis"} — Charada Imports` },
      { name: "description", content: loaderData?.product?.short_description ?? "Tênis original importado." },
    ],
  }),
  component: ProductPage,
});

function ProductPage() {
  const { product, related } = Route.useLoaderData();
  const { addItem, closeCart } = useCart();
  const navigate = useNavigate();
  const [size, setSize] = useState(null);
  const [cep, setCep] = useState("");
  const [shipping, setShipping] = useState(null);
  const [warning, setWarning] = useState("");

  const price = salePrice(product);
  const off = discountPercent(product);
  const sizes = product.sizes || [];

  const choose = (value) => {
    setSize(value);
    setWarning("");
  };

  const add = (goToCheckout) => {
    if (!size) {
      setWarning("Escolha um tamanho para continuar.");
      return;
    }
    addItem(product, size);
    if (goToCheckout) {
      closeCart();
      navigate({ to: "/finalizar-compra" });
    }
  };

  const calculate = () => {
    setShipping(estimateShipping(cep, price));
  };

  return (
    <SiteShell>
      <div className="shell pt-6">
        <Link to="/produtos" className="label-mono inline-flex items-center gap-2 text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-3.5 w-3.5" />
          Catálogo
        </Link>
      </div>

      <section className="shell grid gap-8 py-6 lg:grid-cols-12 lg:gap-10 lg:py-10">
        <div className="lg:col-span-7">
          <div className="relative aspect-[4/5] overflow-hidden bg-card">
            <Image src={productImage(product)} alt={product.image_alt || product.name} className="h-full w-full" fittingType="fill" />
            {off > 0 && <span className="label-mono absolute left-4 top-4 bg-primary px-2.5 py-1.5 text-primary-foreground">-{off}%</span>}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <div className="relative aspect-square overflow-hidden bg-card">
              <Image src={productImage(product)} alt={`${product.name} — detalhe do cabedal`} className="h-full w-full" fittingType="fill" focalPointX={0.32} focalPointY={0.6} />
            </div>
            <div className="relative aspect-square overflow-hidden bg-card">
              <Image src={productImage(product)} alt={`${product.name} — detalhe da entressola`} className="h-full w-full" fittingType="fill" focalPointX={0.7} focalPointY={0.45} />
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-28">
            <p className="label-mono text-primary">{product.brand_name} · {product.category_name}</p>
            <h1 className="mt-3 font-display text-[clamp(1.8rem,3.6vw,2.8rem)] font-bold uppercase leading-tight">
              {product.name}
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-white/70">{product.short_description}</p>

            <div className="mt-6 flex flex-wrap items-baseline gap-3">
              <span className="font-display text-3xl font-semibold text-primary">{brl(price)}</span>
              {off > 0 && <span className="text-sm text-muted-foreground line-through">{brl(product.price_cents)}</span>}
            </div>
            <p className="label-mono mt-2 text-muted-foreground">{installmentLabel(price)}</p>

            <div className="mt-7 border-t border-white/10 pt-6">
              <div className="flex items-center justify-between">
                <span className="label-mono text-white">Tamanho</span>
                <span className="label-mono text-muted-foreground">Numeração BR</span>
              </div>
              <div className="mt-3 grid grid-cols-5 gap-2">
                {sizes.map((variant) => {
                  const soldOut = variant.stock <= 0;
                  return (
                    <button
                      key={variant.size}
                      disabled={soldOut}
                      onClick={() => choose(variant.size)}
                      aria-pressed={size === variant.size}
                      className={`h-11 border font-mono text-sm transition-colors ${
                        soldOut
                          ? "cursor-not-allowed border-white/5 text-white/20 line-through"
                          : size === variant.size
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-white/15 text-white/80 hover:border-primary hover:text-primary"
                      }`}
                    >
                      {formatSize(variant.size)}
                    </button>
                  );
                })}
              </div>
              {warning && <p className="mt-3 text-xs text-destructive">{warning}</p>}
            </div>

            <div className="mt-6 flex flex-col gap-2">
              <button onClick={() => add(false)} className="label-mono bg-primary px-6 py-4 text-primary-foreground transition-colors hover:bg-white">
                Adicionar à sacola
              </button>
              <button onClick={() => add(true)} className="label-mono border border-white/20 px-6 py-4 text-white transition-colors hover:border-primary hover:text-primary">
                Comprar agora
              </button>
            </div>

            <div className="mt-7 border-t border-white/10 pt-6">
              <label htmlFor="cep" className="label-mono text-white">Estimar frete</label>
              <div className="mt-3 flex gap-2">
                <input
                  id="cep"
                  value={cep}
                  onChange={(event) => setCep(event.target.value)}
                  inputMode="numeric"
                  placeholder="00000-000"
                  className="h-11 flex-1 border border-white/15 bg-transparent px-3 font-mono text-sm text-white placeholder:text-muted-foreground focus:outline-none"
                />
                <button onClick={calculate} className="label-mono border border-white/20 px-4 text-white hover:border-primary hover:text-primary">
                  Calcular
                </button>
              </div>
              {shipping && (
                <ul className="mt-3 space-y-2">
                  {shipping.map((option) => (
                    <li key={option.id} className="flex items-center justify-between text-xs text-white/70">
                      <span>{option.label} · {option.days}</span>
                      <span className="font-mono text-white">{option.price_cents === 0 ? "Grátis" : brl(option.price_cents)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {shipping === null && cep.replace(/\D/g, "").length === 8 && (
                <p className="mt-3 text-xs text-destructive">Informe um CEP válido com 8 dígitos.</p>
              )}
            </div>

            <ul className="mt-7 space-y-3 border-t border-white/10 pt-6">
              {[
                [BadgeCheck, "Original importado, com nota fiscal"],
                [Truck, "Envio para todo o Brasil em até 24h após confirmação"],
                [RotateCcw, "Primeira troca de numeração por nossa conta"],
              ].map(([Icon, label]) => (
                <li key={label} className="flex items-start gap-3 text-xs text-white/70">
                  <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  {label}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {product.description && (
        <section className="shell border-t border-white/10 py-10">
          <p className="label-mono text-primary">Sobre o par</p>
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-white/70">{product.description}</p>
        </section>
      )}

      {related.length > 0 && (
        <section className="shell border-t border-white/10 py-10 lg:py-14">
          <h2 className="font-display text-2xl font-semibold uppercase">Da mesma linha</h2>
          <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-9 lg:grid-cols-3">
            {related.map((item) => (
              <ProductCard key={item.slug} product={item} />
            ))}
          </div>
        </section>
      )}
    </SiteShell>
  );
}