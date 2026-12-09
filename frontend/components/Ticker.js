// Faixa de textos correndo. Os itens vão duas vezes para a volta não ter emenda; quem lê a tela ouve o texto uma vez só.
export default function Ticker({ items, className = '' }) {
  return (
    <div className={`faixa ${className}`}>
      <p className="sr-only">{items.join('. ')}.</p>
      <div className="faixa-trilho" aria-hidden="true">
        {[0, 1].map((k) => (
          <span key={k}>{items.map((t, i) => <span key={i}>{t}</span>)}</span>
        ))}
      </div>
    </div>
  );
}
