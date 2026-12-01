import Link from 'next/link';
import { getCategories } from '../lib/catalog';
import Logo from './Logo';
import InstagramLink from './InstagramLink';
import CartButton from './CartButton';

export default async function Header() {
  const categories = await getCategories().catch(() => []); // API fora do ar não derruba o site inteiro
  return (
    <header className="topo">
      <p className="faixa">Fonte dos Tênis · Enviamos para todo o Brasil pelos Correios · Pix ou cartão</p>
      <div className="topo-linha conteudo">
        <Logo />
        <nav aria-label="Categorias" className="menu">
          <ul>
            <li><Link href="/produtos">Todos</Link></li>
            {categories.map((c) => (
              <li key={c.slug}><Link href={`/categoria/${c.slug}`}>{c.name}</Link></li>
            ))}
            <li><Link href="/produtos?ordem=menor-preco" className="menu-oferta">Menor preço</Link></li>
          </ul>
        </nav>
        <form action="/busca" role="search" className="busca">
          <label htmlFor="q" className="sr-only">Buscar produtos</label>
          <svg viewBox="0 0 24 24" width="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          <input id="q" name="q" type="search" placeholder="Buscar tênis, marca…" minLength={2} maxLength={80} required />
          <button type="submit" className="sr-only">Buscar</button>
        </form>
        <InstagramLink className="instagram-topo" />
        <CartButton />
      </div>
    </header>
  );
}
