import Link from 'next/link';
import { getCategories } from '../lib/catalog';
import Logo from './Logo';
import InstagramLink from './InstagramLink';

export default async function Footer() {
  const categories = await getCategories().catch(() => []);
  return (
    <footer className="rodape">
      <div className="conteudo rodape-colunas">
        <div>
          <Logo small />
          <p>Tênis importados originais, conferidos antes do envio.</p>
          <InstagramLink withText className="instagram-rodape" />
        </div>
        <nav aria-label="Loja">
          <p className="rodape-titulo">Loja</p>
          <ul>
            <li><Link href="/produtos">Todos os produtos</Link></li>
            {categories.map((c) => <li key={c.slug}><Link href={`/categoria/${c.slug}`}>{c.name}</Link></li>)}
          </ul>
        </nav>
      </div>
      <div className="conteudo rodape-base">© {new Date().getFullYear()} Charada Imports</div>
    </footer>
  );
}
