// O template é recriado a cada navegação: a página nova entra com uma transição suave (ver .pagina-entrada).
export default function Template({ children }) {
  return <div className="pagina-entrada">{children}</div>;
}
