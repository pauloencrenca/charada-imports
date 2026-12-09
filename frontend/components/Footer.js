import Link from 'next/link';
import { getBrands, getCategories, INSTAGRAM_URL } from '../lib/catalog';
import { whatsappUrl, WHATSAPP_LABEL, GENERIC_MESSAGE } from '../lib/whatsapp';
import Logo from './Logo';

export default async function Footer() {
  const [categories, brands] = await Promise.all([getCategories().catch(() => []), getBrands().catch(() => [])]);
  return (
    <footer className="rodape">
      <div className="conteudo rodape-colunas">
        <div className="rodape-marca">
          <Logo small />
          <p>Tênis importados com curadoria streetwear. Compra on-line com Pix ou cartão e envio para todo o Brasil pelos Correios.</p>
          <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="rodape-insta">@charadaimportss_ ↗</a>
        </div>
        <nav aria-label="Catálogo">
          <p className="rodape-titulo">Catálogo</p>
          <ul>
            <li><Link href="/produtos">Todos os tênis</Link></li>
            {categories.map((c) => <li key={c.slug}><Link href={`/categoria/${c.slug}`}>{c.name}</Link></li>)}
            {brands.map((b) => <li key={b.slug}><Link href={`/marca/${b.slug}`}>{b.name}</Link></li>)}
            <li><Link href="/produtos?ordem=menor-preco">Ofertas</Link></li>
          </ul>
        </nav>
        <nav aria-label="Ajuda">
          <p className="rodape-titulo">Ajuda</p>
          <ul>
            <li><Link href="/ajuda">Central de ajuda</Link></li>
            <li><Link href="/ajuda#envio">Envio e prazo</Link></li>
            <li><Link href="/ajuda#trocas">Trocas e devoluções</Link></li>
            <li><Link href="/ajuda#medidas">Tabela de medidas</Link></li>
            <li><Link href="/favoritos">Favoritos</Link></li>
            <li><Link href="/conta">Minha conta</Link></li>
            <li><a href={whatsappUrl(GENERIC_MESSAGE)} target="_blank" rel="noopener noreferrer">WhatsApp {WHATSAPP_LABEL}</a></li>
          </ul>
        </nav>
        <div>
          <p className="rodape-titulo">Pagamento</p>
          <ul>
            <li>Pix e cartão de crédito</li>
            <li>Pagamento pelo Mercado Pago</li>
            <li>Envio pelos Correios</li>
          </ul>
        </div>
      </div>
      <div className="conteudo rodape-base">
        © {new Date().getFullYear()} Charada Imports · <Link href="/privacidade">Política de privacidade</Link> · <a href="/modelos/CREDITOS.txt">Créditos das fotos ilustrativas</a>
      </div>
    </footer>
  );
}
