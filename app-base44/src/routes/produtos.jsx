import { createFileRoute, useNavigate } from "@tanstack/react-router";
import SiteShell from "@/components/site/SiteShell";
import ProductCard from "@/components/site/ProductCard";
import { listCategories, listProducts } from "@/lib/server-fns";
import { SORT_OPTIONS } from "@/lib/store";

export const Route = createFileRoute("/produtos")({
  validateSearch: (search) => ({
    q: typeof search.q === "string" && search.q.trim() ? search.q.trim().slice(0, 80) : undefined,
    categoria: typeof search.categoria === "string" ? search.categoria : undefined,
    marca: typeof search.marca === "string" ? search.marca : undefined,
    oferta: search.oferta === "1" ? "1" : undefined,
    ordenar: SORT_OPTIONS.some((option) => option.value === search.ordenar) ? search.ordenar : undefined,
  }),
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => {
    const [data, categories] = await Promise.all([
      listProducts({
        data: {
          q: deps.q,
          category: deps.categoria,
          brand: deps.marca,
          offer: deps.oferta === "1",
          sort: deps.ordenar || "recentes",
          limit: 24,
        },
      }),
      listCategories(),
    ]);
    return { ...data, categories };
  },
  head: () => ({
    meta: [
      { title: "Catálogo — Charada Imports" },
      { name: "description", content: "Todos os tênis originais da Charada Imports: Air Max Plus TN, TN3, Zoom Vomero e Shox." },
    ],
  }),
  component: CatalogPage,
});

function CatalogPage() {
  const { items, total, categories } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const activeCategory = categories.find((c) => c.slug === search.categoria);

  const update = (patch) => navigate({ to: "/produtos", search: { ...search, ...patch } });
  const hasFilters = Boolean(search.q || search.categoria || search.marca || search.oferta || search.ordenar);

  return (
    <SiteShell>
      <section className="shell pt-10 lg:pt-14">
        <p className="label-mono text-primary">
          {search.q ? `Busca · ${search.q}` : "Catálogo"}
        </p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <h1 className="font-display text-[clamp(2rem,4.6vw,3.4rem)] font-bold uppercase">
            {activeCategory ? activeCategory.name : "Todos os tênis"}
          </h1>
          <p className="label-mono text-muted-foreground">
            {total} {total === 1 ? "par disponível" : "pares disponíveis"}
          </p>
        </div>
      </section>

      <section className="shell mt-7 flex flex-wrap items-center gap-2 border-y border-white/10 py-4">
        <FilterChip active={!search.categoria} onClick={() => update({ categoria: undefined })}>
          Todas as linhas
        </FilterChip>
        {categories.map((category) => (
          <FilterChip
            key={category.slug}
            active={search.categoria === category.slug}
            onClick={() => update({ categoria: category.slug })}
          >
            {category.name}
          </FilterChip>
        ))}
        <div className="ml-auto flex items-center gap-2">
          <FilterChip active={search.oferta === "1"} onClick={() => update({ oferta: search.oferta === "1" ? undefined : "1" })}>
            Só ofertas
          </FilterChip>
          <select
            value={search.ordenar || "recentes"}
            onChange={(event) => update({ ordenar: event.target.value })}
            aria-label="Ordenar catálogo"
            className="label-mono h-9 border border-white/15 bg-background px-3 text-white focus:outline-none"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value} className="bg-background">
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      <section className="shell py-8">
        {hasFilters && (
          <button onClick={() => navigate({ to: "/produtos" })} className="label-mono mb-6 text-muted-foreground hover:text-primary">
            Limpar filtros
          </button>
        )}

        {items.length === 0 ? (
          <div className="flex flex-col items-start gap-4 border border-white/10 px-6 py-16">
            <p className="font-display text-2xl font-semibold uppercase">Nada por aqui</p>
            <p className="max-w-md text-sm text-muted-foreground">
              Nenhum par atende a esses filtros agora. Fale com a loja no Instagram que a gente avisa
              quando chegar.
            </p>
            <button onClick={() => navigate({ to: "/produtos" })} className="label-mono bg-primary px-6 py-3 text-primary-foreground">
              Ver catálogo completo
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-9 lg:grid-cols-4">
            {items.map((product, index) => (
              <ProductCard key={product.slug} product={product} priority={index < 4} />
            ))}
          </div>
        )}
      </section>
    </SiteShell>
  );
}

function FilterChip({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`label-mono h-9 border px-3 transition-colors ${
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-white/15 text-white/70 hover:border-primary hover:text-primary"
      }`}
    >
      {children}
    </button>
  );
}