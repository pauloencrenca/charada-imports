'use client';

export default function Erro({ reset }) {
  return (
    <div className="aviso">
      <h1>Algo deu errado</h1>
      <p className="muted">Não conseguimos carregar esta página agora. Tente de novo em instantes.</p>
      <button type="button" className="botao" onClick={() => reset()}>Tentar de novo</button>
    </div>
  );
}
