// Conta do visitante (cliente ou admin). A sessão fica em cookie httpOnly; aqui só perguntamos à API.
import { shopApi } from './shop';

export const getMe = () => fetch('/api/conta/me', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : { cliente: null, admin: null })).catch(() => ({ cliente: null, admin: null }));
export const entrar = (email, password) => shopApi('/conta/login', { email, password });
export const cadastrar = (name, email, password) => shopApi('/conta/cadastro', { name, email, password });
export const sair = () => shopApi('/conta/logout', {}).catch(() => null);

// Só caminhos internos (evita mandar o visitante para outro site depois do login).
// "//site" e "/\\site" o navegador trata como outro domínio.
export const destinoSeguro = (v, padrao) => (/^\/(?![/\\])[^\\]*$/.test(v ?? '') ? v : padrao);
