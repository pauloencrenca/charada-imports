import { Link } from "@tanstack/react-router";
import { Instagram } from "lucide-react";
import { STORE } from "@/lib/store";

const COLUMNS = [
  {
    title: "Catálogo",
    links: [
      { label: "Todas as peças", to: "/produtos" },
      { label: "Air Max Plus TN", to: "/produtos", search: { categoria: "air-max-plus-tn" } },
      { label: "Zoom Vomero", to: "/produtos", search: { categoria: "zoom-vomero" } },
      { label: "Shox", to: "/produtos", search: { categoria: "shox" } },
      { label: "Ofertas", to: "/produtos", search: { oferta: "1" } },
    ],
  },
  {
    title: "Ajuda",
    links: [
      { label: "Central de ajuda", to: "/ajuda" },
      { label: "Acompanhar pedido", to: "/pedido" },
      { label: "Favoritos", to: "/favoritos" },
      { label: "Minha conta", to: "/conta" },
    ],
  },
];

export default function SiteFooter() {
  return (
    <footer className="border-t border-white/10 bg-card/30">
      <div className="shell grid gap-10 py-12 md:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <div className="flex items-baseline gap-2">
            <span className="font-display text-2xl font-bold uppercase tracking-tight">Charada</span>
            <span className="label-mono text-muted-foreground">Imports</span>
          </div>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted-foreground">
            Tênis originais importados com curadoria streetwear. Compra online com Pix ou cartão, envio
            para todo o Brasil.
          </p>
          <a
            href={STORE.instagram}
            target="_blank"
            rel="noreferrer"
            className="label-mono mt-6 inline-flex items-center gap-2 border border-white/15 px-4 py-3 text-white/80 transition-colors hover:border-primary hover:text-primary"
          >
            <Instagram className="h-3.5 w-3.5" />
            {STORE.instagramHandle}
          </a>
        </div>

        {COLUMNS.map((column) => (
          <div key={column.title} className="lg:col-span-2">
            <p className="label-mono text-primary">{column.title}</p>
            <ul className="mt-4 space-y-2.5">
              {column.links.map((link) => (
                <li key={link.label}>
                  <Link to={link.to} search={link.search} className="text-sm text-white/70 transition-colors hover:text-white">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div className="lg:col-span-3">
          <p className="label-mono text-primary">Pagamento</p>
          <p className="mt-4 text-sm text-white/70">Pix e cartão de crédito em até 3x sem juros.</p>
          <p className="mt-2 text-sm text-white/70">Frete grátis acima de R$ 499.</p>
          <p className="label-mono mt-6 text-muted-foreground">
            © {new Date().getFullYear()} Charada Imports
          </p>
        </div>
      </div>
    </footer>
  );
}