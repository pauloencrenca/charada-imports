import { redirect } from 'next/navigation';

// O login do painel agora é a tela única /entrar (conta de admin cai no painel).
export default async function LoginPage({ searchParams }) {
  const voltar = (await searchParams)?.voltar;
  redirect(voltar?.startsWith('/admin') ? `/entrar?voltar=${encodeURIComponent(voltar)}` : '/entrar');
}
