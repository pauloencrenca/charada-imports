import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import ProductCard from "@/components/site/ProductCard";

export default function ProductRail({ label, title, description, products, cta, columns = 4 }) {
  if (!products?.length) return null;
  const grid = {
    2: "sm:grid-cols-2",
    3: "sm:grid-cols-2 lg:grid-cols-3",
    4: "grid-cols-2 lg:grid-cols-4",
  }[columns];

  return (
    <section className="shell py-12 lg:py-16">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          {label && <p className="label-mono text-primary">{label}</p>}
          <h2 className="mt-3 font-display text-[clamp(1.7rem,3.4vw,2.6rem)] font-semibold uppercase">{title}</h2>
          {description && <p className="mt-3 max-w-md text-sm text-muted-foreground">{description}</p>}
        </div>
        {cta && (
          <Link to={cta.to} search={cta.search} className="label-mono group flex items-center gap-2 text-white/70 hover:text-primary">
            {cta.label}
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
          </Link>
        )}
      </div>
      <div className={`mt-7 grid gap-x-4 gap-y-9 ${grid}`}>
        {products.map((product, index) => (
          <ProductCard key={product.slug} product={product} priority={index < 2} />
        ))}
      </div>
    </section>
  );
}