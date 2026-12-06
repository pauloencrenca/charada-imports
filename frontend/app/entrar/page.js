'use client';
// Login único da loja. Conta de admin entra no painel; conta de cliente volta para a loja.
import { useState } from 'react';
import { entrar, cadastrar, destinoSeguro } from '../../lib/conta';
import '../../components/conta.css';

const mensagem = (err) => {
  const campos = (err?.details ?? []).map((d) => d.message).filter(Boolean);
  return campos.length ? campos.join('; ') : err?.message || 'Não foi possível entrar. Tente de novo.';
};

export default function Entrar() {
  const [modo, setModo] = useState('entrar');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setOcupado(true);
    setErro('');
    try {
      const r = modo === 'entrar'
        ? await entrar(f.get('email'), f.get('password'))
        : await cadastrar(f.get('name'), f.get('email'), f.get('password'));
      const voltar = new URLSearchParams(window.location.search).get('voltar');
      window.location.href = r.tipo === 'admin'
        ? (voltar?.startsWith('/admin') ? voltar : '/admin')
        : destinoSeguro(voltar?.startsWith('/admin') ? null : voltar, '/');
    } catch (err) {
      setErro(mensagem(err));
      setOcupado(false);
    }
  }

  const novo = modo === 'cadastro';
  return (
    <main className="conteudo conta-pagina">
      <h1 className="titulo-pagina">{novo ? 'Criar conta' : 'Entrar'}</h1>
      <div className="conta-abas">
        <button type="button" aria-pressed={!novo} onClick={() => { setModo('entrar'); setErro(''); }}>Já tenho conta</button>
        <button type="button" aria-pressed={novo} onClick={() => { setModo('cadastro'); setErro(''); }}>Criar conta</button>
      </div>
      <form onSubmit={enviar} className="conta-form" key={modo}>
        {novo && <label className="campo">Nome<input name="name" required autoComplete="name" minLength={2} maxLength={120} /></label>}
        <label className="campo">E-mail<input name="email" type="email" required autoComplete={novo ? 'email' : 'username'} maxLength={190} /></label>
        <label className="campo">Senha<input name="password" type="password" required autoComplete={novo ? 'new-password' : 'current-password'} minLength={novo ? 10 : 1} maxLength={200} />
          {novo && <span className="muted conta-dica">Pelo menos 10 caracteres.</span>}</label>
        {erro && <p className="erro" role="alert">{erro}</p>}
        <button type="submit" className="botao botao-largo" disabled={ocupado}>{ocupado ? 'Aguarde…' : novo ? 'Criar conta' : 'Entrar'}</button>
      </form>
    </main>
  );
}
