// Instala (ou reinstala) as functions e procedures de database/procedures/*.sql.
// Cada arquivo usa CREATE OR REPLACE, então pode rodar quantas vezes quiser. Não altera dados.
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { env } from '../src/config/env.js';
import { connectDb, dbConfig } from '../src/config/db.js';

const expected = process.argv.find((a) => a.startsWith('--expect='))?.split('=')[1];
if (expected !== env.APP_ENV) {
  console.error(`Recusado: este comando espera APP_ENV=${expected ?? '(informe --expect=)'}, mas o ambiente carregado é ${env.APP_ENV}.`);
  process.exit(1);
}

const dir = fileURLToPath(new URL('../../database/procedures/', import.meta.url));
const conn = await connectDb(dbConfig);
let exitCode = 0;
try {
  for (const name of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
    await conn.query(await readFile(dir + name, 'utf8'));
    console.log(`✓ ${name}`);
  }
} catch (err) {
  console.error(`Erro: ${err.message}`);
  exitCode = 1;
} finally {
  await conn.end();
}
process.exit(exitCode);
