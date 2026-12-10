import Link from 'next/link';
import { getBrands, getCategories } from '../lib/catalog';
import Logo from './Logo';
import InstagramLink from './InstagramLink';
import CartButton from './CartButton';
import FavoritesLink from './FavoritesLink';
import ContaButton from './ContaButton';
import MenuRolagem from './MenuRolagem';
import Ticker from './Ticker';

export default async function Header() {
  // API fora do ar não derruba o site inteiro
  const [categories, brands] = await Promise.all([getCategories().catch(() => []), getBrands().catch(() => [])]);
  return (
    <header className="topo">
      <Ticker items={['Fonte dos Tênis', 'Frete grátis acima de R$ 499', '5% off no Pix', '3x sem juros', 'Envio em até 24h', 'Primeira troca grátis', 'Nota fiscal e garantia']} />
      <div className="topo-linha conteudo">
        <Logo />
        <MenuRolagem>
            <li><Link href="/produtos">Novidades</Link></li>
            {brands.map((b) => (
              <li key={`marca-${b.slug}`}><Link href={`/marca/${b.slug}`} className="menu-marca">{b.name}</Link></li>
            ))}
            {categories.map((c) => (
              <li key={c.slug}><Link href={`/categoria/${c.slug}`}>{c.name}</Link></li>
            ))}
            <li><Link href="/produtos?ordem=menor-preco" className="menu-oferta">Ofertas</Link></li>
            <li><Link href="/ajuda">Ajuda</Link></li>
        </MenuRolagem>
        <form action="/busca" role="search" className="busca">
          <label htmlFor="q" className="sr-only">Buscar produtos</label>
          <svg viewBox="0 0 24 24" width="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          <input id="q" name="q" type="search" placeholder="Buscar modelo, cor ou marca…" minLength={2} maxLength={80} required />
          <button type="submit" className="sr-only">Buscar</button>
        </form>
        <InstagramLink className="instagram-topo" />
        <FavoritesLink />
        <ContaButton />
        <CartButton />
      </div>
    </header>
  );
}
