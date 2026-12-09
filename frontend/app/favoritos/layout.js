// Lista pessoal (fica no navegador de cada cliente): não entra no Google.
export const metadata = { title: 'Favoritos', robots: { index: false } };

export default function FavoritosLayout({ children }) {
  return children;
}
