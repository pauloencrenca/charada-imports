// Instala (ou reinstala) as functions e procedures de database/procedures/*.sql.
// Cada arquivo faz DROP IF EXISTS + CREATE, então pode rodar quantas vezes quiser.
// Com o log binário do MySQL ligado (padrão no MySQL 8), criar FUNCTION exige SUPER ou
// log_bin_trust_function_creators=1: se recusar, rode uma vez como root:  SET GLOBAL log_bin_trust_function_creators = 1;
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { env } from '../src/config/env.js';

const expected = process.argv.find((a) => a.startsWith('--expect='))?.split('=')[1];
if (expected !== env.APP_ENV) {
  console.error(`Recusado: este comando espera APP_ENV=${expected ?? '(informe --expect=)'}, mas o ambiente carregado é ${env.APP_ENV}.`);
  process.exit(1);
}

const dir = fileURLToPath(new URL('../../database/procedures/', import.meta.url));
const conn = await mysql.createConnection({
  host: env.DB_HOST, port: env.DB_PORT, user: env.DB_USER, password: env.DB_PASSWORD, database: env.DB_NAME, multipleStatements: true,
});
let exitCode = 0;
try {
  for (const name of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
    await conn.query(await readFile(dir + name, 'utf8'));
    console.log(`✓ ${name}`);
  }
} catch (err) {
  console.error(`Erro: ${err.message}`);
  if (err.errno === 1419) console.error('Rode uma vez como root: SET GLOBAL log_bin_trust_function_creators = 1;  e tente de novo.');
  exitCode = 1;
} finally {
  await conn.end();
}
process.exit(exitCode);
