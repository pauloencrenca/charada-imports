import { createFileRoute, Link } from "@tanstack/react-router";
import { LogOut } from "lucide-react";
import SiteShell from "@/components/site/SiteShell";
import { useAuth } from "@/lib/AuthContext";
import { listMyOrders } from "@/lib/server-fns";
import { brl, formatSize } from "@/lib/store";

export const Route = createFileRoute("/_authed/conta")({
  ssr: false,
  loader: () => listMyOrders(),
  head: () => ({ meta: [{ title: "Minha conta — Charada Imports" }] }),
  component: AccountPage,
});

const STATUS = {
  aguardando_pagamento: "Aguardando pagamento",
  pago: "Pagamento confirmado",
  enviado: "Enviado",
  cancelado: "Cancelado",
};

function AccountPage() {
  const orders = Route.useLoaderData();
  const { user, logout } = useAuth();

  return (
    <SiteShell>
      <section className="shell flex flex-wrap items-end justify-between gap-4 pt-10 lg:pt-14">
        <div>
          <p className="label-mono text-primary">Minha conta</p>
          <h1 className="mt-3 font-display text-[clamp(2rem,4.6vw,3.4rem)] font-bold uppercase">
            {user?.full_name || "Sua conta"}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">{user?.email}</p>
        </div>
        <button
          onClick={() => logout()}
          className="label-mono flex items-center gap-2 border border-white/20 px-4 py-3 text-white/80 hover:border-primary hover:text-primary"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sair
        </button>
      </section>

      <section className="shell py-8">
        <h2 className="font-display text-xl font-semibold uppercase">Meus pedidos</h2>
        {orders.length === 0 ? (
          <div className="mt-5 flex flex-col items-start gap-4 border border-white/10 px-6 py-12">
            <p className="text-sm text-muted-foreground">
              Nenhum pedido nesta conta ainda. Compras sem login podem ser consultadas em
              Acompanhar pedido.
            </p>
            <Link to="/produtos" className="label-mono bg-primary px-6 py-3 text-primary-foreground">
              Ver catálogo
            </Link>
          </div>
        ) : (
          <ul className="mt-5 divide-y divide-white/10 border-y border-white/10">
            {orders.map((order) => (
              <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div>
                  <p className="label-mono text-primary">{order.order_number}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {(order.items || [])
                      .map((item) => `${item.name} · ${formatSize(item.size)}`)
                      .join(" / ")}
                  </p>
                </div>
                <div className="flex items-center gap-6">
                  <span className="label-mono text-white/70">{STATUS[order.status] || order.status}</span>
                  <span className="font-display text-lg font-semibold">{brl(order.total_cents)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </SiteShell>
  );
}