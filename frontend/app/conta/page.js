'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getMe, sair } from '../../lib/conta';
import '../../components/conta.css';

export default function Conta() {
  const [me, setMe] = useState(null);
  useEffect(() => {
    getMe().then((d) => {
      if (!d.cliente && !d.admin) window.location.href = '/entrar?voltar=/conta';
      else setMe(d);
    });
  }, []);

  async function sairDaConta() {
    await sair();
    window.location.href = '/';
  }

  if (!me) return <main className="conteudo conta-pagina"><p className="muted">Carregando…</p></main>;
  const quem = me.cliente ?? me.admin;
  return (
    <main className="conteudo conta-pagina">
      <h1 className="titulo-pagina">Minha conta</h1>
      {me.cliente && <p><strong>{me.cliente.name}</strong></p>}
      <p className="muted">{quem.email}</p>
      <div className="conta-acoes">
        {me.admin && <Link href="/admin" className="botao">Abrir o painel</Link>}
        <Link href="/produtos" className="botao">Ver os tênis</Link>
        <button type="button" className="botao-link" onClick={sairDaConta}>Sair</button>
      </div>
    </main>
  );
}
