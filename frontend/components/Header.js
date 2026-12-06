import Link from 'next/link';
import { getBrands, getCategories } from '../lib/catalog';
import Logo from './Logo';
import InstagramLink from './InstagramLink';
import CartButton from './CartButton';
import FavoritesLink from './FavoritesLink';
import ContaButton from './ContaButton';
import MenuRolagem from './MenuRolagem';

export default async function Header() {
  // API fora do ar não derruba o site inteiro
  const [categories, brands] = await Promise.all([getCategories().catch(() => []), getBrands().catch(() => [])]);
  return (
    <header className="topo">
      <div className="faixa">
        <p className="sr-only">Fonte dos Tênis. Enviamos para todo o Brasil pelos Correios. Pix ou cartão.</p>
        {/* texto repetido para a faixa correr sem emenda; a cópia fica oculta para leitores de tela */}
        <div className="faixa-trilho" aria-hidden="true">
          {[0, 1].map((k) => (
            <span key={k}>Fonte dos Tênis <i>✦</i> Enviamos para todo o Brasil pelos Correios <i>✦</i> Pix ou cartão <i>✦</i> Atendimento no WhatsApp <i>✦</i> </span>
          ))}
        </div>
      </div>
      <div className="topo-linha conteudo">
        <Logo />
        <MenuRolagem>
            <li><Link href="/produtos">Todos</Link></li>
            {brands.map((b) => (
              <li key={`marca-${b.slug}`}><Link href={`/marca/${b.slug}`} className="menu-marca">{b.name}</Link></li>
            ))}
            {categories.map((c) => (
              <li key={c.slug}><Link href={`/categoria/${c.slug}`}>{c.name}</Link></li>
            ))}
            <li><Link href="/produtos?ordem=menor-preco" className="menu-oferta">Menor preço</Link></li>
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
