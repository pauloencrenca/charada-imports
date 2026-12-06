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
          <p>Fonte dos Tênis. Loja on-line, enviamos para todo o Brasil pelos Correios.</p>
        </div>
        <nav aria-label="Loja">
          <p className="rodape-titulo">Loja</p>
          <ul>
            <li><Link href="/produtos">Todos os produtos</Link></li>
            {categories.map((c) => <li key={c.slug}><Link href={`/categoria/${c.slug}`}>{c.name}</Link></li>)}
          </ul>
        </nav>
        {brands.length > 0 && (
          <nav aria-label="Marcas">
            <p className="rodape-titulo">Marcas</p>
            <ul>{brands.map((b) => <li key={b.slug}><Link href={`/marca/${b.slug}`}>{b.name}</Link></li>)}</ul>
          </nav>
        )}
        <div>
          <p className="rodape-titulo">Atendimento</p>
          <ul>
            <li><a href={whatsappUrl(GENERIC_MESSAGE)} target="_blank" rel="noopener noreferrer">WhatsApp {WHATSAPP_LABEL}</a></li>
            <li><a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">Instagram @charadaimportss_</a></li>
            <li><Link href="/carrinho">Minha sacola</Link></li>
          </ul>
        </div>
        <nav aria-label="Ajuda">
          <p className="rodape-titulo">Ajuda</p>
          <ul>
            <li><Link href="/ajuda#comprar">Como comprar</Link></li>
            <li><Link href="/ajuda#envio">Envio e prazo</Link></li>
            <li><Link href="/ajuda#trocas">Trocas e devoluções</Link></li>
            <li><Link href="/ajuda#medidas">Tabela de medidas</Link></li>
            <li><Link href="/favoritos">Meus favoritos</Link></li>
          </ul>
        </nav>
        <div>
          <p className="rodape-titulo">Pagamento e envio</p>
          <ul>
            <li>Pix</li>
            <li>Cartão de crédito</li>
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
