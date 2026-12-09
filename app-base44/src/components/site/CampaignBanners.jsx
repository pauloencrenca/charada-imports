import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { Image } from "@/components/ui/image";
import { MEDIA } from "@/lib/media";

const CAMPAIGNS = [
  {
    label: "Campanha TN",
    title: "A silhueta que virou assinatura",
    copy: "Air Max Plus TN e TN3 em preto, vermelho e azul.",
    image: MEDIA.campaignTn,
    to: { to: "/produtos", search: { categoria: "air-max-plus-tn" } },
  },
  {
    label: "Corrida urbana",
    title: "Vomero para o dia inteiro",
    copy: "Amortecimento premium para correr e viver a cidade.",
    image: MEDIA.campaignVomero,
    to: { to: "/produtos", search: { categoria: "zoom-vomero" } },
  },
];

export default function CampaignBanners() {
  return (
    <section className="shell grid gap-4 py-4 lg:grid-cols-2">
      {CAMPAIGNS.map((campaign) => (
        <Link
          key={campaign.label}
          to={campaign.to.to}
          search={campaign.to.search}
          className="group relative block aspect-[16/11] overflow-hidden bg-card"
        >
          <Image
            src={campaign.image}
            alt={campaign.title}
            className="h-full w-full transition-transform duration-[900ms] ease-out group-hover:scale-[1.05]"
            fittingType="fill"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 md:p-7">
            <div>
              <p className="label-mono text-primary">{campaign.label}</p>
              <h2 className="mt-2.5 max-w-sm font-display text-2xl font-semibold uppercase leading-tight md:text-3xl">
                {campaign.title}
              </h2>
              <p className="mt-2 max-w-xs text-sm text-white/70">{campaign.copy}</p>
            </div>
            <span className="label-mono flex shrink-0 items-center gap-2 border border-white/25 px-3 py-2.5 text-white transition-colors group-hover:border-primary group-hover:text-primary">
              Ver
              <ArrowUpRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </Link>
      ))}
    </section>
  );
}