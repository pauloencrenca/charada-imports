import Link from 'next/link';
import { getCategories } from '../lib/catalog';
import { whatsappUrl, WHATSAPP_LABEL, GENERIC_MESSAGE } from '../lib/whatsapp';
import Logo from './Logo';
import InstagramLink from './InstagramLink';

export default async function Footer() {
  const categories = await getCategories().catch(() => []);
  return (
    <footer className="rodape">
      <div className="conteudo rodape-colunas">
        <div>
          <Logo small />
          <p>Fonte dos Tênis. Loja on-line, enviamos para todo o Brasil pelos Correios.</p>
          <InstagramLink withText className="instagram-rodape" />
          <a href={whatsappUrl(GENERIC_MESSAGE)} target="_blank" rel="noopener noreferrer" className="whatsapp-rodape">WhatsApp {WHATSAPP_LABEL}</a>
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
