import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Lock } from "lucide-react";
import { Image } from "@/components/ui/image";
import SiteShell from "@/components/site/SiteShell";
import { useCart } from "@/lib/shop-store";
import { createOrder } from "@/lib/server-fns";
import {
  brl,
  estimateShipping,
  formatSize,
  installmentLabel,
  productImage,
  STORE,
} from "@/lib/store";

export const Route = createFileRoute("/finalizar-compra")({
  head: () => ({ meta: [{ title: "Finalizar compra — Charada Imports" }] }),
  component: CheckoutPage,
});

const FIELDS = [
  { key: "customer_name", label: "Nome completo", placeholder: "Como no documento", span: "sm:col-span-2" },
  { key: "email", label: "E-mail", placeholder: "voce@email.com" },
  { key: "phone", label: "WhatsApp", placeholder: "(11) 90000-0000" },
  { key: "cpf", label: "CPF", placeholder: "000.000.000-00" },
  { key: "cep", label: "CEP", placeholder: "00000-000" },
  { key: "address", label: "Endereço", placeholder: "Rua, avenida", span: "sm:col-span-2" },
  { key: "address_number", label: "Número", placeholder: "123" },
  { key: "complement", label: "Complemento", placeholder: "Apto, bloco (opcional)" },
  { key: "district", label: "Bairro", placeholder: "Centro" },
  { key: "city", label: "Cidade", placeholder: "São Paulo" },
  { key: "state", label: "UF", placeholder: "SP" },
];

function CheckoutPage() {
  const { items, subtotal, clear } = useCart();
  const [form, setForm] = useState({});
  const [shippingMethod, setShippingMethod] = useState("economico");
  const [payment, setPayment] = useState("pix");
  const [confirmed, setConfirmed] = useState(null);
  const [error, setError] = useState("");

  const create = useServerFn(createOrder);
  const mutation = useMutation({
    mutationFn: (payload) => create({ data: payload }),
    onSuccess: (order) => {
      setConfirmed(order);
      clear();
    },
    onError: (failure) => setError(failure?.message || "Não foi possível registrar o pedido."),
  });

  const options = useMemo(
    () => estimateShipping(form.cep, subtotal) || [],
    [form.cep, subtotal]
  );
  const shipping = options.find((option) => option.id === shippingMethod) || options[0];
  const total = subtotal + (shipping?.price_cents || 0);

  const setField = (key, value) => {
    setError("");
    setForm((current) => ({ ...current, [key]: value }));
  };

  const submit = (event) => {
    event.preventDefault();
    setError("");
    const missing = FIELDS.filter((field) => !String(form[field.key] || "").trim());
    if (missing.length) {
      setError("Preencha todos os campos obrigatórios do endereço.");
      return;
    }
    if (!shipping) {
      setError("Informe um CEP válido para calcular o frete.");
      return;
    }
    mutation.mutate({
      customer_name: form.customer_name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      cpf: form.cpf.trim(),
      cep: form.cep.trim(),
      address: form.address.trim(),
      address_number: form.address_number.trim(),
      complement: form.complement?.trim() || undefined,
      district: form.district.trim(),
      city: form.city.trim(),
      state: form.state.trim().toUpperCase().slice(0, 2),
      shipping_method: shipping.id,
      payment_method: payment,
      items: items.map((item) => ({ slug: item.slug, size: item.size, qty: item.qty })),
    });
  };

  if (confirmed) {
    return (
      <SiteShell>
        <section className="shell max-w-2xl py-16">
          <span className="flex h-12 w-12 items-center justify-center border border-primary text-primary">
            <Check className="h-6 w-6" />
          </span>
          <p className="label-mono mt-6 text-primary">Pedido registrado</p>
          <h1 className="mt-3 font-display text-[clamp(2rem,4.6vw,3.2rem)] font-bold uppercase">
            {confirmed.order_number}
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-white/70">
            Pagamento via {confirmed.payment_method === "pix" ? "Pix" : "cartão de crédito"} registrado como
            pendente. A loja confirma o pagamento no e-mail informado antes de enviar ({confirmed.shipping_label}).
          </p>
          <div className="mt-8 flex items-baseline justify-between border-y border-white/10 py-4">
            <span className="label-mono text-muted-foreground">Total</span>
            <span className="font-display text-2xl font-semibold">{brl(confirmed.total_cents)}</span>
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/produtos" className="label-mono bg-primary px-6 py-3 text-primary-foreground">
              Continuar comprando
            </Link>
            <Link to="/pedido" className="label-mono border border-white/20 px-6 py-3 text-white hover:border-primary hover:text-primary">
              Acompanhar pedido
            </Link>
          </div>
        </section>
      </SiteShell>
    );
  }

  return (
    <SiteShell>
      <section className="shell pt-10 lg:pt-14">
        <p className="label-mono text-primary">Checkout</p>
        <h1 className="mt-3 font-display text-[clamp(2rem,4.6vw,3.4rem)] font-bold uppercase">
          Finalizar compra
        </h1>
      </section>

      {items.length === 0 ? (
        <section className="shell py-10">
          <div className="flex flex-col items-start gap-4 border border-white/10 px-6 py-16">
            <p className="font-display text-2xl font-semibold uppercase">Sacola vazia</p>
            <p className="text-sm text-muted-foreground">Adicione um par para finalizar a compra.</p>
            <Link to="/produtos" className="label-mono bg-primary px-6 py-3 text-primary-foreground">
              Ver catálogo
            </Link>
          </div>
        </section>
      ) : (
        <form onSubmit={submit} className="shell grid gap-10 py-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="grid gap-4 sm:grid-cols-2">
              {FIELDS.map((field) => (
                <label key={field.key} className={`flex flex-col gap-2 ${field.span || ""}`}>
                  <span className="label-mono text-muted-foreground">{field.label}</span>
                  <input
                    value={form[field.key] || ""}
                    onChange={(event) => setField(field.key, event.target.value)}
                    placeholder={field.placeholder}
                    className="h-11 border border-white/15 bg-transparent px-3 text-sm text-white placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                  />
                </label>
              ))}
            </div>

            <div className="mt-8">
              <p className="label-mono text-white">Frete</p>
              {options.length === 0 ? (
                <p className="mt-3 text-xs text-muted-foreground">
                  Informe o CEP para ver as opções de envio. Frete grátis acima de {brl(STORE.freeShippingFrom)}.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {options.map((option) => (
                    <label
                      key={option.id}
                      className={`flex cursor-pointer items-center justify-between gap-3 border px-4 py-3 text-sm transition-colors ${
                        shippingMethod === option.id ? "border-primary text-white" : "border-white/15 text-white/70"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="shipping"
                          value={option.id}
                          checked={shippingMethod === option.id}
                          onChange={() => setShippingMethod(option.id)}
                          className="accent-[#d4ff00]"
                        />
                        <span>
                          {option.label}
                          <span className="label-mono ml-2 text-muted-foreground">{option.days}</span>
                        </span>
                      </span>
                      <span className="font-mono text-xs">
                        {option.price_cents === 0 ? "Grátis" : brl(option.price_cents)}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-8">
              <p className="label-mono text-white">Pagamento</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {[
                  { id: "pix", label: "Pix", copy: "Aprovação na hora" },
                  { id: "cartao", label: "Cartão de crédito", copy: installmentLabel(total) },
                ].map((option) => (
                  <label
                    key={option.id}
                    className={`flex cursor-pointer flex-col gap-1 border px-4 py-3 transition-colors ${
                      payment === option.id ? "border-primary" : "border-white/15"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="payment"
                        value={option.id}
                        checked={payment === option.id}
                        onChange={() => setPayment(option.id)}
                        className="accent-[#d4ff00]"
                      />
                      <span className="label-mono text-white">{option.label}</span>
                    </span>
                    <span className="pl-6 text-xs text-muted-foreground">{option.copy}</span>
                  </label>
                ))}
              </div>
            </div>

            {error && <p className="mt-6 border border-destructive/40 px-4 py-3 text-xs text-destructive">{error}</p>}

            <button
              type="submit"
              disabled={mutation.isPending}
              className="label-mono mt-8 flex w-full items-center justify-center gap-2 bg-primary px-6 py-4 text-primary-foreground transition-colors hover:bg-white disabled:opacity-60"
            >
              <Lock className="h-3.5 w-3.5" />
              {mutation.isPending ? "Registrando pedido…" : `Confirmar pedido · ${brl(total)}`}
            </button>
            <p className="mt-3 text-xs text-muted-foreground">
              Pagamento online com Pix ou cartão. A loja confirma o pagamento antes do envio.
            </p>
          </div>

          <aside className="lg:col-span-5">
            <div className="border border-white/10 p-6 lg:sticky lg:top-28">
              <p className="label-mono text-primary">Seu pedido</p>
              <ul className="mt-4 divide-y divide-white/10">
                {items.map((item) => (
                  <li key={item.key} className="flex gap-3 py-3">
                    <div className="h-20 w-16 shrink-0 overflow-hidden bg-card">
                      <Image src={productImage(item)} alt={item.name} className="h-full w-full" fittingType="fill" />
                    </div>
                    <div className="flex flex-1 flex-col text-xs">
                      <span className="leading-tight text-white">{item.name}</span>
                      <span className="label-mono mt-1 text-muted-foreground">
                        Tam. {formatSize(item.size)} · {item.qty} un.
                      </span>
                      <span className="mt-auto font-mono text-white">{brl(item.price_cents * item.qty)}</span>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-4 space-y-2 border-t border-white/10 pt-4 text-xs">
                <div className="flex justify-between text-white/70">
                  <span>Subtotal</span>
                  <span className="font-mono text-white">{brl(subtotal)}</span>
                </div>
                <div className="flex justify-between text-white/70">
                  <span>Frete</span>
                  <span className="font-mono text-white">{shipping ? (shipping.price_cents === 0 ? "Grátis" : brl(shipping.price_cents)) : "—"}</span>
                </div>
                <div className="flex items-baseline justify-between border-t border-white/10 pt-3">
                  <span className="label-mono text-white">Total</span>
                  <span className="font-display text-xl font-semibold text-primary">{brl(total)}</span>
                </div>
              </div>
            </div>
          </aside>
        </form>
      )}
    </SiteShell>
  );
}