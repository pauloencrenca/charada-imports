import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="aviso">
      <h1>Página não encontrada</h1>
      <p className="muted">O produto ou a página que você procurou não existe ou saiu do ar.</p>
      <Link href="/produtos" className="botao">Ver produtos</Link>
    </div>
  );
}
