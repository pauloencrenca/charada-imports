import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { Image } from "@/components/ui/image";
import { MEDIA } from "@/lib/media";

export default function EditorialSection() {
  return (
    <section className="shell grid gap-8 py-12 lg:grid-cols-12 lg:items-center lg:py-16">
      <div className="relative lg:col-span-6">
        <div className="relative aspect-[5/4] overflow-hidden bg-card">
          <Image
            src={MEDIA.editorial}
            alt="Detalhe macro de cabedal, cadarço e costura de tênis preto"
            className="h-full w-full"
            fittingType="fill"
          />
        </div>
        <span className="label-mono absolute -bottom-3 left-4 bg-primary px-3 py-2 text-primary-foreground">
          Curadoria Charada
        </span>
      </div>
      <div className="lg:col-span-5 lg:col-start-8">
        <p className="label-mono text-primary">Como escolhemos</p>
        <h2 className="mt-3 font-display text-[clamp(1.7rem,3.4vw,2.6rem)] font-semibold uppercase">
          Poucos pares. Nenhum achado.
        </h2>
        <p className="mt-5 text-sm leading-relaxed text-white/70">
          Cada modelo entra no catálogo depois de conferir origem, costura e numeração. Não trabalhamos
          com saldo, réplica ou lote duvidoso: só tênis original, com nota e garantia.
        </p>
        <p className="mt-4 text-sm leading-relaxed text-white/70">
          O estoque é por tamanho, atualizado a cada venda. Se o seu número aparece disponível, ele existe
          de verdade na prateleira.
        </p>
        <Link
          to="/ajuda"
          className="label-mono group mt-7 inline-flex items-center gap-2 border-b border-primary pb-1 text-primary"
        >
          Entender a compra
          <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5" />
        </Link>
      </div>
    </section>
  );
}