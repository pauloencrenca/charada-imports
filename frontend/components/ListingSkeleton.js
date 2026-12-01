// Esqueleto das listas de produtos enquanto a página carrega.
export default function ListingSkeleton() {
  return (
    <div aria-busy="true" aria-label="Carregando produtos">
      <div className="esqueleto esqueleto-titulo" />
      <ul className="grade" aria-hidden="true">
        {Array.from({ length: 8 }, (_, i) => (
          <li key={i}>
            <div className="esqueleto esqueleto-foto" />
            <div className="esqueleto esqueleto-linha" style={{ width: '40%' }} />
            <div className="esqueleto esqueleto-linha" style={{ width: '80%' }} />
            <div className="esqueleto esqueleto-linha" style={{ width: '35%' }} />
          </li>
        ))}
      </ul>
    </div>
  );
}
