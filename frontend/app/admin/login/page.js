'use client';
import { useState } from 'react';
import { api, errorText } from '../lib';

export default function LoginPage() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function entrar(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      await api('/auth/login', { method: 'POST', body: { email: form.get('email'), password: form.get('password') } });
      const back = new URLSearchParams(window.location.search).get('voltar');
      window.location.href = back?.startsWith('/admin') ? back : '/admin'; // só volta para dentro do painel
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <main className="adm-login">
      <h1>Painel Charada</h1>
      <form onSubmit={entrar} className="card stack">
        <label>E-mail<input name="email" type="email" autoComplete="username" required /></label>
        <label>Senha<input name="password" type="password" autoComplete="current-password" required /></label>
        {error && <p className="erro" role="alert">{error}</p>}
        <button type="submit" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </main>
  );
}
