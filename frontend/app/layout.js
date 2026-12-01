import './globals.css';
import Link from 'next/link';
import Header from '../components/Header';
import { SITE_URL, ALLOW_INDEXING } from '../lib/catalog';

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Charada Imports', template: '%s | Charada Imports' },
  description: 'Tênis importados originais com entrega para todo o Brasil.',
  openGraph: { siteName: 'Charada Imports', locale: 'pt_BR', type: 'website' },
  // Fica fora do Google até ALLOW_INDEXING=true (ligar só quando a loja estiver no ar).
  robots: ALLOW_INDEXING ? { index: true, follow: true } : { index: false, follow: false },
};

export const viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <body>
        <a href="#principal" className="pular">Pular para o conteúdo</a>
        <Header />
        <main id="principal" className="conteudo">{children}</main>
        <footer className="rodape">
          <div className="conteudo">
            <Link href="/" className="logo">Charada Imports</Link>
            <p className="muted">© {new Date().getFullYear()} Charada Imports. Todos os direitos reservados.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
