// Componente de SERVIDOR: roda no Node, não no navegador. Aqui ele consulta a API Express
// diretamente (servidor com servidor) e mostra o resultado já pronto no HTML.
export const dynamic = 'force-dynamic'; // sem cache: sempre o estado atual
export const metadata = { title: 'Status do sistema', robots: { index: false, follow: false } };

async function checkApi() {
  const base = process.env.API_URL ?? 'http://localhost:3001';
  try {
    const res = await fetch(`${base}/api/health/ready`, { cache: 'no-store' });
    return { ok: res.ok, body: await res.json() };
  } catch {
    return { ok: false, body: null };
  }
}

export default async function Home() {
  const api = await checkApi();
  return (
    <div className="page">
      <h1>Charada Imports</h1>
      <p className="muted">Ambiente de desenvolvimento · Etapa 1</p>
      <section className="card">
        <h2>Status do sistema</h2>
        <p>
          API:{' '}
          <strong className={api.ok ? 'ok' : 'erro'}>
            {api.ok ? 'conectada' : api.body ? 'respondeu, mas não está pronta' : 'indisponível'}
          </strong>
        </p>
        <p>
          Banco de dados:{' '}
          <strong className={api.ok ? 'ok' : 'erro'}>
            {api.ok
              ? `ok (${api.body.migrations.applied}/${api.body.migrations.required} migrações aplicadas)`
              : api.body?.database === 'ok'
                ? 'migrações pendentes: rode "npm run migrate"'
                : 'sem resposta'}
          </strong>
        </p>
      </section>
    </div>
  );
}
