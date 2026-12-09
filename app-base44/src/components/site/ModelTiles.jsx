import { Link } from "@tanstack/react-router";
import { Image } from "@/components/ui/image";
import { categoryImage } from "@/lib/store";

export default function ModelTiles({ categories }) {
  return (
    <section className="shell py-12 lg:py-16">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <p className="label-mono text-primary">Compre por modelo</p>
          <h2 className="mt-3 font-display text-[clamp(1.7rem,3.4vw,2.6rem)] font-semibold uppercase">
            Escolha a linha
          </h2>
        </div>
        <p className="max-w-sm text-sm text-muted-foreground">
          Cada família tem caimento e amortecimento próprios. Comece pela que combina com o seu pé.
        </p>
      </div>

      <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {categories.map((category) => (
          <Link
            key={category.slug}
            to="/produtos"
            search={{ categoria: category.slug }}
            className="group relative block overflow-hidden bg-card"
          >
            <div className="relative aspect-[3/4] w-full">
              <Image
                src={categoryImage(category)}
                alt={category.name}
                className="h-full w-full transition-transform duration-700 ease-out group-hover:scale-[1.06]"
                fittingType="fill"
              />
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 p-4">
              <span className="font-display text-lg font-semibold uppercase leading-tight">{category.name}</span>
              <span className="label-mono text-primary opacity-0 transition-opacity group-hover:opacity-100">Ver</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}