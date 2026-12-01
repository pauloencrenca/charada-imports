import Link from 'next/link';
import { getCategories } from '../lib/catalog';

export default async function Header() {
  const categories = await getCategories().catch(() => []); // API fora do ar não derruba o site inteiro
  return (
    <header className="topo">
      <div className="topo-linha conteudo">
        <Link href="/" className="logo">Charada Imports</Link>
        <form action="/busca" role="search" className="busca">
          <label htmlFor="q" className="sr-only">Buscar produtos</label>
          <input id="q" name="q" type="search" placeholder="Buscar produtos" minLength={2} maxLength={80} required />
          <button type="submit">Buscar</button>
        </form>
      </div>
      <nav aria-label="Categorias" className="menu">
        <ul className="conteudo">
          <li><Link href="/produtos">Todos</Link></li>
          {categories.map((c) => (
            <li key={c.slug}><Link href={`/categoria/${c.slug}`}>{c.name}</Link></li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
