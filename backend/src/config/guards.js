// Travas de segurança para scripts que ESCREVEM dados (ex.: seed de demonstração).
// Duas camadas: (1) variáveis e argumentos; (2) o banco REALMENTE conectado (SELECT DATABASE()).
const PROTECTED_DATABASES = ['nexus', 'mysql', 'sys', 'information_schema', 'performance_schema'];
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1'];

// Camada 1: só passa se TODAS as condições forem verdadeiras; senão lista todos os problemas.
export function assertSeedTarget({ env, argv }) {
  const problems = [];
  if (env.APP_ENV !== 'development') problems.push(`APP_ENV deve ser "development" (atual: "${env.APP_ENV}")`);
  if (!argv.includes('--expect=development')) problems.push('falta o argumento --expect=development');
  if (PROTECTED_DATABASES.includes(String(env.DB_NAME).toLowerCase())) problems.push(`o banco "${env.DB_NAME}" é protegido`);
  if (!String(env.DB_NAME).endsWith('_dev')) problems.push('o nome do banco deve terminar em _dev');
  if (!LOCAL_HOSTS.includes(env.DB_HOST)) problems.push('o MySQL deve ser local (DB_HOST=localhost ou 127.0.0.1)');
  if (!argv.includes(`--confirm=${env.DB_NAME}`)) problems.push(`confirme o banco de destino com --confirm=${env.DB_NAME}`);
  if (problems.length > 0) throw new Error(`Seed recusado:\n- ${problems.join('\n- ')}`);
}

// Camada 2: pergunta ao próprio MySQL a qual banco ESTA conexão está ligada.
// Não basta confiar em DB_NAME: o que vale é o que o servidor responde.
export async function assertConnectedDatabase(conn, env) {
  const [[row]] = await conn.query('SELECT DATABASE() AS name');
  const actual = row?.name ?? null;
  const problems = [];
  if (actual === null) problems.push('a conexão não está ligada a nenhum banco');
  else {
    if (actual !== env.DB_NAME) problems.push(`conectado a "${actual}", mas DB_NAME é "${env.DB_NAME}"`);
    if (PROTECTED_DATABASES.includes(actual.toLowerCase())) problems.push(`o banco "${actual}" é protegido`);
    if (!actual.endsWith('_dev')) problems.push(`o banco conectado ("${actual}") não termina em _dev`);
  }
  if (problems.length > 0) throw new Error(`Seed recusado (banco conectado):\n- ${problems.join('\n- ')}`);
  return actual;
}

// ÚNICA porta de entrada para o seed obter uma conexão de escrita.
// Roda as duas camadas ANTES de devolver a conexão; assim nenhum INSERT/UPDATE/DELETE
// acontece antes da confirmação. Se algo falhar, a conexão é fechada e o erro é lançado.
// `connect` é injetado (o seed passa mysql.createConnection; os testes passam um dublê).
export async function openGuardedSeedConnection({ env, argv, connect }) {
  assertSeedTarget({ env, argv }); // camada 1 (nem chega a conectar se falhar)
  const conn = await connect({
    host: env.DB_HOST, port: env.DB_PORT, user: env.DB_USER, password: env.DB_PASSWORD, database: env.DB_NAME,
  });
  try {
    await assertConnectedDatabase(conn, env); // camada 2
    return conn;
  } catch (err) {
    await conn.end().catch(() => {});
    throw err;
  }
}
