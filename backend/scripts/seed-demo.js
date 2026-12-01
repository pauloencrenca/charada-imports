// Insere dados de DEMONSTRAÇÃO no banco de desenvolvimento.
// Uso: npm run seed:demo -- --confirm=charada_dev
// Recusa (sem conectar ou sem gravar) se não for development, banco *_dev local, com --confirm correto
// e com SELECT DATABASE() batendo com DB_NAME. Veja src/config/guards.js e src/seed/demoSeed.js.
import mysql from 'mysql2/promise';
import { env } from '../src/config/env.js';
import { runDemoSeed } from '../src/seed/demoSeed.js';

try {
  const created = await runDemoSeed({ env, argv: process.argv.slice(2), connect: (opts) => mysql.createConnection(opts) });
  const total = Object.values(created).reduce((a, b) => a + b, 0);
  console.log(total ? `Seed de demonstração concluído. Inseridos: ${JSON.stringify(created)}` : 'Dados de demonstração já existiam: nada foi inserido.');
  process.exit(0);
} catch (err) {
  console.error(err.code === 'ER_DUP_ENTRY' ? `Seed abortado (conflito com dado existente): ${err.message}` : err.message);
  process.exit(1);
}
