import { createFileRoute, Link } from "@tanstack/react-router";
import SiteShell from "@/components/site/SiteShell";
import Hero from "@/components/site/Hero";
import ProductRail from "@/components/site/ProductRail";
import BrandStrip from "@/components/site/BrandStrip";
import CampaignBanners from "@/components/site/CampaignBanners";
import ModelTiles from "@/components/site/ModelTiles";
import EditorialSection from "@/components/site/EditorialSection";
import TrustBar from "@/components/site/TrustBar";
import InstagramSection from "@/components/site/InstagramSection";
import FaqSection from "@/components/site/FaqSection";
import { getHome } from "@/lib/server-fns";

export const Route = createFileRoute("/")({
  loader: () => getHome(),
  head: () => ({
    meta: [
      { title: "Charada Imports — Tênis originais importados" },
      {
        name: "description",
        content:
          "Air Max Plus TN, TN3, Zoom Vomero e Shox originais. Pix ou cartão em até 3x sem juros e envio para todo o Brasil.",
      },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { featured, offers, latest, categories, brands } = Route.useLoaderData();
  const drops = featured.length ? featured : latest.slice(0, 4);

  return (
    <SiteShell>
      <Hero />
      {latest.length === 0 ? (
        <section className="shell py-16">
          <div className="flex flex-col items-start gap-4 border border-white/10 px-6 py-14">
            <p className="label-mono text-primary">Catálogo em atualização</p>
            <h2 className="font-display text-2xl font-semibold uppercase">
              Novos pares chegando
            </h2>
            <p className="max-w-md text-sm text-muted-foreground">
              Estamos conferindo os próximos pares. Fale com a loja no Instagram para saber as cores
              que entram primeiro.
            </p>
          </div>
        </section>
      ) : (
        <>
          <ProductRail
            label="Em destaque"
            title="Drop da semana"
            description="Os pares que saíram primeiro nesta temporada."
            products={drops}
            cta={{ label: "Ver tudo", to: "/produtos" }}
          />
          <CampaignBanners />
          <ModelTiles categories={categories} />
          <BrandStrip brands={brands} />
          <ProductRail
            label="Novidades"
            title="Chegou na Charada"
            description="Últimos pares conferidos e liberados no estoque."
            products={latest}
            cta={{ label: "Catálogo completo", to: "/produtos" }}
          />
          {offers.length > 0 && (
            <ProductRail
              label="Ofertas"
              title="Preço de importação"
              description="Pares com desconto aplicado direto no catálogo."
              products={offers}
              columns={3}
              cta={{ label: "Só ofertas", to: "/produtos", search: { oferta: "1" } }}
            />
          )}
        </>
      )}
      <EditorialSection />
      <TrustBar />
      <InstagramSection />
      <FaqSection />
      <section className="shell pb-12">
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-8">
          <p className="label-mono text-muted-foreground">
            Compra com cadastro ou como visitante
          </p>
          <Link to="/conta" className="label-mono text-primary hover:text-white">
            Entrar na minha conta
          </Link>
        </div>
      </section>
    </SiteShell>
  );
}