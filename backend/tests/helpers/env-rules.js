// Regras PURAS (sem efeitos colaterais) que definem o que é um ambiente de teste seguro.
// O arquivo se chama env-rules.js (e não test-*.js) para o Node não tratá-lo como arquivo de teste.
export const TEST_DATABASE = 'charada_test';
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1'];

// Confere as VARIÁVEIS de ambiente. Retorna a lista de problemas (vazia = ok).
export function checkTestEnv(env) {
  const problems = [];
  if (env.APP_ENV !== 'test') problems.push(`APP_ENV deve ser "test" (atual: "${env.APP_ENV}")`);
  if (env.DB_NAME !== TEST_DATABASE) problems.push(`DB_NAME deve ser exatamente "${TEST_DATABASE}" (atual: "${env.DB_NAME}")`);
  if (String(env.DB_NAME).toLowerCase() === 'nexus') problems.push('o banco "nexus" nunca pode ser usado em testes');
  if (!LOCAL_HOSTS.includes(env.DB_HOST)) problems.push('o banco deve ser local (DB_HOST=localhost ou 127.0.0.1)');
  return problems;
}

// Confere o banco REAL da conexão, o valor devolvido por SELECT current_database().
export function checkConnectedDatabase(actual) {
  if (actual === TEST_DATABASE) return [];
  const problems = [`a conexão está em "${actual ?? 'nenhum banco'}", mas deveria estar em "${TEST_DATABASE}"`];
  if (String(actual).toLowerCase() === 'nexus') problems.push('o banco "nexus" nunca pode ser usado em testes');
  return problems;
}
