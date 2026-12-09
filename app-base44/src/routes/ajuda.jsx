import { createFileRoute, Link } from "@tanstack/react-router";
import { Instagram, PackageCheck, ShieldCheck, Truck } from "lucide-react";
import SiteShell from "@/components/site/SiteShell";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { STORE } from "@/lib/store";

export const Route = createFileRoute("/ajuda")({
  head: () => ({
    meta: [
      { title: "Ajuda — Charada Imports" },
      { name: "description", content: "Originalidade, pagamento com Pix ou cartão, prazo de envio, troca de numeração e guia de tamanhos." },
    ],
  }),
  component: HelpPage,
});

const TOPICS = [
  {
    icon: ShieldCheck,
    title: "Originalidade",
    copy: "Todos os pares são originais importados, conferidos peça por peça, com nota fiscal e garantia.",
  },
  {
    icon: PackageCheck,
    title: "Pagamento",
    copy: "Pix ou cartão de crédito em até 3x sem juros, direto no site. O pedido segue para envio após a confirmação.",
  },
  {
    icon: Truck,
    title: "Envio",
    copy: "Postagem em até 24h após a confirmação. Prazo de 2 a 11 dias úteis conforme região e frete.",
  },
];

const FAQ = [
  ["Como escolho meu tamanho?", "Use o número que você já usa nos seus tênis de corrida. O estoque é por tamanho: se aparece disponível, existe de verdade."],
  ["Posso trocar a numeração?", "Sim. A primeira troca de numeração é por nossa conta, com o tênis sem uso e na embalagem original."],
  ["Vocês emitem nota fiscal?", "Sim, todos os pedidos saem com nota fiscal."],
  ["Quanto custa o frete?", "O frete é calculado pelo CEP no produto ou no checkout. Acima de R$ 499 o envio econômico sai grátis."],
  ["Consigo comprar sem cadastro?", "Sim. Você fecha o pedido informando nome, e-mail, WhatsApp, CPF e endereço."],
];

function HelpPage() {
  return (
    <SiteShell>
      <section className="shell pt-10 lg:pt-14">
        <p className="label-mono text-primary">Central de ajuda</p>
        <h1 className="mt-3 max-w-2xl font-display text-[clamp(2rem,4.6vw,3.4rem)] font-bold uppercase">
          Tudo o que você precisa saber antes de comprar
        </h1>
      </section>

      <section className="shell grid gap-px py-8 sm:grid-cols-3">
        {TOPICS.map(({ icon: Icon, title, copy }) => (
          <div key={title} className="border border-white/10 p-5">
            <Icon className="h-4 w-4 text-primary" />
            <p className="label-mono mt-4 text-white">{title}</p>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{copy}</p>
          </div>
        ))}
      </section>

      <section className="shell grid gap-8 py-8 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <h2 className="font-display text-2xl font-semibold uppercase">Perguntas frequentes</h2>
          <a
            href={STORE.instagram}
            target="_blank"
            rel="noreferrer"
            className="label-mono mt-5 inline-flex items-center gap-2 border border-white/15 px-4 py-3 text-white/80 hover:border-primary hover:text-primary"
          >
            <Instagram className="h-3.5 w-3.5" />
            Falar com a loja
          </a>
        </div>
        <div className="lg:col-span-7 lg:col-start-6">
          <Accordion type="single" collapsible className="border-t border-white/10">
            {FAQ.map(([question, answer], index) => (
              <AccordionItem key={question} value={`help-${index}`} className="border-b border-white/10">
                <AccordionTrigger className="py-5 text-left font-display text-base font-medium uppercase tracking-tight hover:no-underline">
                  {question}
                </AccordionTrigger>
                <AccordionContent className="pb-5 text-sm leading-relaxed text-muted-foreground">
                  {answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
          <Link to="/pedido" className="label-mono mt-6 inline-block border-b border-primary pb-1 text-primary">
            Acompanhar meu pedido
          </Link>
        </div>
      </section>
    </SiteShell>
  );
}