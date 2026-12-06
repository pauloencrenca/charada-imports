'use client';
// Botão da conta no topo: "Entrar" para visitante, primeiro nome para cliente e "Painel" para o admin.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getMe } from '../lib/conta';
import './conta.css';

const icone = <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>;

export default function ContaButton() {
  const [me, setMe] = useState(null);
  useEffect(() => { getMe().then(setMe); }, []);

  if (me?.admin) return <Link href="/admin" className="conta-topo">{icone}<span className="conta-texto">Painel</span></Link>;
  if (me?.cliente) {
    const nome = me.cliente.name.split(' ')[0];
    return <Link href="/conta" className="conta-topo" aria-label={`Minha conta (${nome})`}>{icone}<span className="conta-texto">{nome}</span></Link>;
  }
  return <Link href="/entrar" className="conta-topo">{icone}<span className="conta-texto">Entrar</span></Link>;
}
