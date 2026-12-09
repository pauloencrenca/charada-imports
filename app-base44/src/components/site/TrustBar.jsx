import { BadgeCheck, CreditCard, RotateCcw, Truck } from "lucide-react";

const ITEMS = [
  { icon: BadgeCheck, title: "Original importado", copy: "Nota fiscal em todo pedido" },
  { icon: Truck, title: "Envio para todo o Brasil", copy: "Rastreio em cada etapa" },
  { icon: CreditCard, title: "Pix e cartão", copy: "Até 3x sem juros" },
  { icon: RotateCcw, title: "Troca de numeração", copy: "Primeira troca por nossa conta" },
];

export default function TrustBar() {
  return (
    <section className="border-y border-white/10 bg-card/40">
      <div className="shell grid gap-px py-8 sm:grid-cols-2 lg:grid-cols-4">
        {ITEMS.map(({ icon: Icon, title, copy }) => (
          <div key={title} className="flex items-start gap-3 py-3 sm:px-6">
            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div>
              <p className="label-mono text-white">{title}</p>
              <p className="mt-1.5 text-xs text-muted-foreground">{copy}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}