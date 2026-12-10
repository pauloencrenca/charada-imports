// Importe este arquivo PRIMEIRO em todo teste que toca no banco.
//
// Ele usa "top-level await": o arquivo de teste só começa a ser executado DEPOIS que as verificações
// abaixo terminam. Se qualquer uma falhar, o erro interrompe o carregamento do arquivo: nenhum teste
// roda e nada é gravado no banco.
//   1) variáveis: APP_ENV=test, DB_NAME exatamente "charada_test", banco local, nunca "nexus";
//   2) conexão real: abre uma conexão própria (somente leitura de fato) e confere SELECT current_database().
import { env } from '../../src/config/env.js';
import { connectDb } from '../../src/config/db.js';
import { TEST_DATABASE, checkTestEnv, checkConnectedDatabase } from './env-rules.js';

const refuse = (problems) =>
  new Error(`Testes recusados:\n- ${problems.join('\n- ')}\nNenhum teste foi executado e nada foi gravado no banco.`);

const envProblems = checkTestEnv(env);
if (envProblems.length > 0) throw refuse(envProblems);

let actual;
let conn;
try {
  conn = await connectDb({
    host: env.DB_HOST, port: env.DB_PORT, user: env.DB_USER, password: env.DB_PASSWORD, database: TEST_DATABASE,
  });
  const [[row]] = await conn.query('SELECT current_database() AS name');
  actual = row?.name;
} catch (err) {
  throw refuse([`não foi possível confirmar a conexão com "${TEST_DATABASE}" (${err.code ?? err.message})`]);
} finally {
  if (conn) await conn.end().catch(() => {}); // a conexão de verificação nunca fica aberta
}
const connectionProblems = checkConnectedDatabase(actual);
if (connectionProblems.length > 0) throw refuse(connectionProblems);

// Verificação extra para testes que ESCREVEM: confere o banco do POOL que o próprio teste vai usar.
// Chame com "await" no topo do arquivo de teste, antes de qualquer INSERT/UPDATE/DELETE.
export async function assertPoolIsTestDatabase(pool) {
  let name;
  try {
    const [[row]] = await pool.query('SELECT current_database() AS name');
    name = row?.name;
  } catch (err) {
    await pool.end().catch(() => {});
    throw refuse([`não foi possível confirmar o banco do pool (${err.code ?? err.message})`]);
  }
  const problems = checkConnectedDatabase(name);
  if (problems.length > 0) {
    await pool.end().catch(() => {}); // não deixa conexão aberta ao recusar
    throw refuse(problems);
  }
}
