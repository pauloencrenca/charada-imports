import { ArrowUpRight } from "lucide-react";
import { Image } from "@/components/ui/image";
import { MEDIA } from "@/lib/media";
import { STORE } from "@/lib/store";

const SHOTS = [MEDIA.tn3, MEDIA.vomeroRed, MEDIA.shox, MEDIA.tnBlue];

export default function InstagramSection() {
  return (
    <section className="shell py-12 lg:py-16">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <p className="label-mono text-primary">Na rua com a Charada</p>
          <h2 className="mt-3 font-display text-[clamp(1.7rem,3.4vw,2.6rem)] font-semibold uppercase">
            {STORE.instagramHandle}
          </h2>
        </div>
        <a
          href={STORE.instagram}
          target="_blank"
          rel="noreferrer"
          className="label-mono group flex items-center gap-2 text-white/70 hover:text-primary"
        >
          Seguir no Instagram
          <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </a>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-3">
        {SHOTS.map((shot) => (
          <a
            key={shot}
            href={STORE.instagram}
            target="_blank"
            rel="noreferrer"
            className="group relative block aspect-square overflow-hidden bg-card"
          >
            <Image
              src={shot}
              alt="Foto da Charada Imports no Instagram"
              className="h-full w-full transition-transform duration-700 ease-out group-hover:scale-105"
              fittingType="fill"
            />
          </a>
        ))}
      </div>
    </section>
  );
}