import { Link } from "@tanstack/react-router";

export default function BrandStrip({ brands }) {
  if (!brands?.length) return null;

  return (
    <section className="shell">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-white/10 py-6">
        <span className="label-mono text-primary">Marcas</span>
        {brands.map((brand) => (
          <Link
            key={brand.slug}
            to="/produtos"
            search={{ marca: brand.slug }}
            className="font-display text-lg font-semibold uppercase tracking-tight text-white/70 transition-colors hover:text-primary"
          >
            {brand.name}
          </Link>
        ))}
        <Link to="/produtos" className="label-mono ml-auto text-white/50 hover:text-primary">
          Catálogo completo
        </Link>
      </div>
    </section>
  );
}