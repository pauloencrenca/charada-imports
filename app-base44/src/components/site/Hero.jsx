import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { Image } from "@/components/ui/image";
import { MEDIA } from "@/lib/media";
import Ticker from "@/components/site/Ticker";

export default function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-white/10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_75%_20%,rgba(212,255,0,0.10),transparent_55%)]"
      />
      <div className="shell relative grid gap-10 py-12 lg:grid-cols-12 lg:items-center lg:gap-8 lg:py-16">
        <div className="lg:col-span-7">
          <p className="label-mono flex items-center gap-3 text-primary">
            <span className="h-px w-8 bg-primary" /> Drop 012 · Inverno 26
          </p>
          <h1 className="animate-rise mt-5 text-[clamp(2.6rem,7vw,5.4rem)] font-bold uppercase">
            Tênis que não <span className="text-primary">pedem licença.</span>
          </h1>
          <p className="mt-6 max-w-lg text-base leading-relaxed text-white/70">
            Curadoria de tênis originais importados: Air Max Plus TN, TN3, Zoom Vomero e Shox.
            Numerado conferido, nota fiscal e envio para todo o Brasil.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Link
              to="/produtos"
              className="label-mono group flex items-center gap-3 bg-primary px-7 py-4 text-primary-foreground transition-colors hover:bg-white"
            >
              Ver o catálogo
              <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
            <Link
              to="/produtos"
              search={{ categoria: "air-max-plus-tn" }}
              className="label-mono border border-white/20 px-7 py-4 text-white/80 transition-colors hover:border-primary hover:text-primary"
            >
              Linha TN
            </Link>
          </div>
          <dl className="mt-12 grid max-w-xl grid-cols-3 gap-5 border-t border-white/10 pt-6">
            {[
              ["Original", "Importado e conferido"],
              ["3x", "Sem juros no cartão"],
              ["24h", "Envio após confirmação"],
            ].map(([value, label]) => (
              <div key={value}>
                <dt className="font-display text-2xl font-semibold text-white">{value}</dt>
                <dd className="label-mono mt-1.5 text-muted-foreground">{label}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative lg:col-span-5">
          <div className="relative aspect-[4/5] overflow-hidden bg-card">
            <Image src={MEDIA.hero} alt="Tênis preto em estúdio com luz lateral" className="h-full w-full" fittingType="fill" priority />
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 bg-gradient-to-t from-black/80 to-transparent p-4">
              <span className="label-mono text-white/80">Foto de estúdio · Coleção 012</span>
              <span className="label-mono text-primary">Em estoque</span>
            </div>
          </div>
          <div className="absolute -left-3 top-6 hidden border border-primary/60 bg-background/80 px-3 py-2 backdrop-blur lg:block">
            <span className="label-mono text-primary">100% original</span>
          </div>
        </div>
      </div>
      <Ticker
        className="border-t border-white/10 text-white/45"
        items={["Air Max Plus TN", "TN3", "Zoom Vomero", "Shox NZ", "Importados", "Charada Imports"]}
      />
    </section>
  );
}