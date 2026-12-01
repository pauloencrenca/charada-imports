import './globals.css';
import { Archivo, Inter, Yellowtail } from 'next/font/google';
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

const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--fonte-titulo' });
const inter = Inter({ subsets: ['latin'], variable: '--fonte-texto' });
const script = Yellowtail({ subsets: ['latin'], weight: '400', variable: '--fonte-script' });

export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#0A0A0A' };

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR" className={`${archivo.variable} ${inter.variable} ${script.variable}`}>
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
