import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Search } from "lucide-react";
import SiteShell from "@/components/site/SiteShell";
import { getOrder } from "@/lib/server-fns";
import { brl, formatSize } from "@/lib/store";

export const Route = createFileRoute("/pedido")({
  head: () => ({ meta: [{ title: "Acompanhar pedido — Charada Imports" }] }),
  component: OrderPage,
});

const STATUS = {
  aguardando_pagamento: "Aguardando pagamento",
  pago: "Pagamento confirmado",
  enviado: "Enviado",
  cancelado: "Cancelado",
};

function OrderPage() {
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const lookup = useServerFn(getOrder);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setOrder(null);
    setLoading(true);
    try {
      const found = await lookup({ data: { order_number: code, email } });
      if (!found) setError("Não encontramos um pedido com esse número e e-mail.");
      else setOrder(found);
    } catch {
      setError("Não foi possível consultar o pedido agora. Tente de novo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SiteShell>
      <section className="shell max-w-2xl pt-10 lg:pt-14">
        <p className="label-mono text-primary">Acompanhar pedido</p>
        <h1 className="mt-3 font-display text-[clamp(2rem,4.6vw,3.4rem)] font-bold uppercase">
          Onde está meu par
        </h1>
        <p className="mt-4 text-sm text-muted-foreground">
          Use o número do pedido (CH-...) e o e-mail informado na compra.
        </p>

        <form onSubmit={submit} className="mt-8 grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-2">
            <span className="label-mono text-muted-foreground">Número do pedido</span>
            <input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="CH-00000000"
              className="h-11 border border-white/15 bg-transparent px-3 font-mono text-sm text-white placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-2">
            <span className="label-mono text-muted-foreground">E-mail</span>
            <input
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="voce@email.com"
              className="h-11 border border-white/15 bg-transparent px-3 text-sm text-white placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
          </label>
          <button
            type="submit"
            disabled={loading}
            className="label-mono flex items-center justify-center gap-2 bg-primary px-6 py-4 text-primary-foreground transition-colors hover:bg-white disabled:opacity-60 sm:col-span-2"
          >
            <Search className="h-3.5 w-3.5" />
            {loading ? "Consultando…" : "Consultar pedido"}
          </button>
        </form>

        {error && <p className="mt-6 border border-destructive/40 px-4 py-3 text-xs text-destructive">{error}</p>}

        {order && (
          <div className="mt-8 border border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
              <div>
                <p className="label-mono text-primary">{order.order_number}</p>
                <p className="mt-1 text-sm text-white">{STATUS[order.status] || order.status}</p>
              </div>
              <span className="font-display text-xl font-semibold">{brl(order.total_cents)}</span>
            </div>
            <ul className="divide-y divide-white/10">
              {(order.items || []).map((item) => (
                <li key={`${item.slug}-${item.size}`} className="flex items-center justify-between px-5 py-3 text-xs">
                  <span className="text-white/80">
                    {item.name} · Tam. {formatSize(item.size)} · {item.qty} un.
                  </span>
                  <span className="font-mono text-white">{brl(item.price_cents * item.qty)}</span>
                </li>
              ))}
            </ul>
            <p className="border-t border-white/10 px-5 py-4 text-xs text-muted-foreground">
              {order.shipping_label} para {order.city}/{order.state} · {order.shipping_days}
            </p>
          </div>
        )}
      </section>
    </SiteShell>
  );
}