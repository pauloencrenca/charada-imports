import AdminShell from './AdminShell';

// O painel nunca aparece no Google, mesmo com ALLOW_INDEXING=true.
export const metadata = { title: 'Painel', robots: { index: false, follow: false } };

export default function AdminLayout({ children }) {
  return <AdminShell>{children}</AdminShell>;
}
