import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Heart, Menu, Search, ShoppingBag, X } from "lucide-react";
import { useCart, useFavorites } from "@/lib/shop-store";
import { STORE } from "@/lib/store";
import Ticker from "@/components/site/Ticker";

const NAV = [
  { label: "Novidades", to: "/produtos" },
  { label: "Air Max Plus TN", to: "/produtos", search: { categoria: "air-max-plus-tn" } },
  { label: "Vomero", to: "/produtos", search: { categoria: "zoom-vomero" } },
  { label: "Ofertas", to: "/produtos", search: { oferta: "1" } },
  { label: "Ajuda", to: "/ajuda" },
];

export default function SiteHeader() {
  const [term, setTerm] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const { count, openCart } = useCart();
  const { slugs } = useFavorites();
  const navigate = useNavigate();

  const search = (event) => {
    event.preventDefault();
    setMenuOpen(false);
    navigate({ to: "/produtos", search: { q: term.trim() || undefined } });
  };

  return (
    <header className="sticky top-0 z-40">
      <Ticker
        items={[
          "Frete grátis acima de R$ 499",
          "3x sem juros no cartão",
          "Pix com desconto no checkout",
          "100% originais",
          "Envio para todo o Brasil",
        ]}
      />
      <div className="border-b border-white/10 bg-background/85 backdrop-blur-xl">
        <div className="shell flex h-16 items-center gap-6 md:h-20">
          <Link to="/" className="flex items-baseline gap-2">
            <span className="font-display text-xl font-bold uppercase tracking-tight md:text-2xl">Charada</span>
            <span className="label-mono hidden text-muted-foreground sm:block">Imports</span>
          </Link>

          <nav className="hidden flex-1 items-center justify-center gap-7 lg:flex">
            {NAV.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                search={item.search}
                className="label-mono lime-underline text-white/65 transition-colors hover:text-white"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-1 md:gap-2">
            <form onSubmit={search} className="hidden items-center gap-2 border border-white/15 px-3 md:flex">
              <Search className="h-3.5 w-3.5 text-muted-foreground" />
              <input
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                placeholder="Buscar tênis"
                aria-label="Buscar tênis"
                className="label-mono h-9 w-32 bg-transparent text-white placeholder:text-muted-foreground focus:outline-none lg:w-44"
              />
            </form>
            <Link to="/favoritos" aria-label="Favoritos" className="relative p-2 text-white/75 transition-colors hover:text-primary">
              <Heart className="h-4.5 w-4.5" />
              {slugs.length > 0 && <Badge value={slugs.length} />}
            </Link>
            <button onClick={openCart} aria-label="Abrir sacola" className="relative p-2 text-white/75 transition-colors hover:text-primary">
              <ShoppingBag className="h-4.5 w-4.5" />
              {count > 0 && <Badge value={count} />}
            </button>
            <button
              onClick={() => setMenuOpen(true)}
              aria-label="Abrir menu"
              className="p-2 text-white/75 transition-colors hover:text-primary lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      {menuOpen && (
        <div className="fixed inset-0 z-50 flex flex-col bg-background lg:hidden">
          <div className="shell flex h-16 items-center justify-between border-b border-white/10">
            <span className="label-mono text-muted-foreground">Menu</span>
            <button onClick={() => setMenuOpen(false)} aria-label="Fechar menu" className="p-2 text-white">
              <X className="h-5 w-5" />
            </button>
          </div>
          <form onSubmit={search} className="shell flex items-center gap-3 border-b border-white/10 py-4">
            <Search className="h-4 w-4 text-primary" />
            <input
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Buscar tênis"
              aria-label="Buscar tênis"
              className="label-mono h-11 flex-1 bg-transparent text-white placeholder:text-muted-foreground focus:outline-none"
            />
          </form>
          <nav className="shell flex flex-1 flex-col justify-center gap-2">
            {NAV.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                search={item.search}
                onClick={() => setMenuOpen(false)}
                className="border-b border-white/10 py-4 font-display text-3xl font-semibold uppercase tracking-tight"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <a href={STORE.instagram} target="_blank" rel="noreferrer" className="shell label-mono py-6 text-primary">
            {STORE.instagramHandle}
          </a>
        </div>
      )}
    </header>
  );
}

function Badge({ value }) {
  return (
    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 font-mono text-[9px] font-medium text-primary-foreground">
      {value}
    </span>
  );
}