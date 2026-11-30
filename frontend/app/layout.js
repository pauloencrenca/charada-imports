import './globals.css';

export const metadata = {
  title: 'Charada Imports',
  description: 'Loja virtual em desenvolvimento',
  robots: { index: false, follow: false }, // não indexar enquanto a loja não estiver no ar (remover na publicação)
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
