// Dados estruturados (schema.org) para o Google. O replace impede que um texto do banco feche a tag <script>.
export default function JsonLd({ data }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}
