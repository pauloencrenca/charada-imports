import Link from 'next/link';

// Cabeçalho de seção: rótulo mono, título, descrição e um link à direita (ou um texto de apoio).
export default function SectionHead({ label, title, description, aside, cta }) {
  return (
    <div className="cabeca-secao">
      <div>
        {label && <p className="rotulo-mono">{label}</p>}
        <h2 className="titulo-secao">{title}</h2>
        {description && <p className="cabeca-desc">{description}</p>}
      </div>
      {aside && <p className="cabeca-desc cabeca-aside">{aside}</p>}
      {cta && (cta.external
        ? <a href={cta.href} target="_blank" rel="noopener noreferrer" className="link-seta">{cta.label} <span aria-hidden="true">→</span></a>
        : <Link href={cta.href} className="link-seta">{cta.label} <span aria-hidden="true">→</span></Link>)}
    </div>
  );
}
