import { Link } from "@tanstack/react-router";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const FAQ = [
  {
    q: "Os tênis são originais?",
    a: "Sim. Todos os pares são originais importados, conferidos peça por peça, e acompanham nota fiscal e garantia.",
  },
  {
    q: "Como funciona o pagamento?",
    a: "Você paga online com Pix ou cartão de crédito em até 3x sem juros. O pedido só é liberado para envio após a confirmação do pagamento.",
  },
  {
    q: "Qual o prazo de entrega?",
    a: "O envio acontece em até 24h após a confirmação. O prazo varia de 2 a 11 dias úteis conforme a região e o frete escolhido no checkout.",
  },
  {
    q: "Posso trocar o tamanho?",
    a: "Pode. A primeira troca de numeração é por nossa conta, desde que o tênis esteja sem uso e na embalagem original.",
  },
  {
    q: "Como escolho meu número?",
    a: "Use o número que você já usa nos seus tênis de corrida. Em caso de dúvida, chame a loja no Instagram antes de fechar o pedido.",
  },
];

export default function FaqSection() {
  return (
    <section className="shell grid gap-8 py-12 lg:grid-cols-12 lg:py-16">
      <div className="lg:col-span-4">
        <p className="label-mono text-primary">Informações de compra</p>
        <h2 className="mt-3 font-display text-[clamp(1.7rem,3.4vw,2.6rem)] font-semibold uppercase">
          Antes de fechar
        </h2>
        <p className="mt-4 text-sm text-muted-foreground">
          Dúvidas sobre originalidade, pagamento, prazo e troca.
        </p>
        <Link to="/ajuda" className="label-mono mt-5 inline-block border-b border-primary pb-1 text-primary">
          Central de ajuda
        </Link>
      </div>
      <div className="lg:col-span-7 lg:col-start-6">
        <Accordion type="single" collapsible className="border-t border-white/10">
          {FAQ.map((item, index) => (
            <AccordionItem key={item.q} value={`faq-${index}`} className="border-b border-white/10">
              <AccordionTrigger className="py-5 text-left font-display text-base font-medium uppercase tracking-tight hover:no-underline">
                {item.q}
              </AccordionTrigger>
              <AccordionContent className="pb-5 text-sm leading-relaxed text-muted-foreground">
                {item.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}