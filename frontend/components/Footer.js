import Link from 'next/link';
import { getCategories, WHATSAPP_URL, WHATSAPP_LABEL } from '../lib/catalog';
import Logo from './Logo';
import InstagramLink from './InstagramLink';

export default async function Footer() {
  const categories = await getCategories().catch(() => []);
  return (
    <footer className="rodape">
      <div className="conteudo rodape-colunas">
        <div>
          <Logo small />
          <p>Fonte dos tênis. Loja 100% on-line, enviamos para todo o Brasil pelos Correios.</p>
          <InstagramLink withText className="instagram-rodape" />
          <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="whatsapp-rodape">WhatsApp {WHATSAPP_LABEL}</a>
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
