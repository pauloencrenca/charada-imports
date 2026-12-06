'use client';
// Moldura do painel: confere a sessão e mostra o menu. A segurança de verdade está na API
// (toda rota /api/admin exige sessão); aqui é só para levar ao login quando a sessão acabou.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { api } from './lib';
import './admin.css';

const NAV = [
  { href: '/admin/pedidos', label: 'Pedidos' },
  { href: '/admin', label: 'Produtos' },
  { href: '/admin/cadastros', label: 'Marcas e categorias' },
  { href: '/admin/auditoria', label: 'Auditoria' },
];

export default function AdminShell({ children }) {
  const pathname = usePathname();
  const isLogin = pathname === '/admin/login';
  const [admin, setAdmin] = useState(null);

  useEffect(() => {
    if (!isLogin) api('/auth/me').then((d) => setAdmin(d.admin)).catch(() => {});
  }, [isLogin]);

  const voltar = <Link href="/" className="adm-voltar">← Voltar para a loja</Link>;
  if (isLogin) return <div className="adm"><div className="adm-top">{voltar}</div>{children}</div>;
  if (!admin) return <div className="adm"><p className="adm-page muted">Carregando…</p></div>;

  async function sair() {
    await api('/auth/logout', { method: 'POST', body: {} }).catch(() => {});
    window.location.href = '/admin/login';
  }

  return (
    <div className="adm">
      <header className="adm-top">
        <strong>Charada · Painel</strong>
        {voltar}
        <nav>
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={pathname === n.href ? 'on' : ''}>{n.label}</Link>
          ))}
        </nav>
        <span className="muted small">{admin.email}</span>
        <button type="button" className="btn-link" onClick={sair}>Sair</button>
      </header>
      <div className="adm-page">{children}</div>
    </div>
  );
}
