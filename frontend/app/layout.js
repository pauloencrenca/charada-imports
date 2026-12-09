import './globals.css';
import { Space_Grotesk, Inter, JetBrains_Mono } from 'next/font/google';
import WhatsAppFloat from '../components/WhatsAppFloat';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { SITE_URL, ALLOW_INDEXING } from '../lib/catalog';

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Charada Imports', template: '%s | Charada Imports' },
  description: 'Charada Imports, a Fonte dos Tênis. Loja on-line com envio para todo o Brasil pelos Correios. Pague com Pix ou cartão.',
  openGraph: { siteName: 'Charada Imports', locale: 'pt_BR', type: 'website' },
  // Fica fora do Google até ALLOW_INDEXING=true (ligar só quando a loja estiver no ar).
  robots: ALLOW_INDEXING ? { index: true, follow: true } : { index: false, follow: false },
};

const titulo = Space_Grotesk({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--fonte-titulo' });
const inter = Inter({ subsets: ['latin'], variable: '--fonte-texto' });
const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--fonte-mono' });

export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#080808' };

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR" className={`${titulo.variable} ${inter.variable} ${mono.variable}`}>
      <body>
        <a href="#principal" className="pular">Pular para o conteúdo</a>
        <Header />
        <main id="principal" className="conteudo">{children}</main>
        <Footer />
        <WhatsAppFloat />
      </body>
    </html>
  );
}
