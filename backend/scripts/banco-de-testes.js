// (Nome sem "test" de propósito: o Node trataria scripts/test-*.js como arquivo de teste.)
// Sobe um Postgres DE TESTES em memória (PGlite, sem instalar nada), aplica as migrações e roda os testes.
// Cada execução começa com o banco vazio, numa pasta temporária apagada no final.
// Uso: npm test   (lê .env.test; DB_HOST deve ser 127.0.0.1 e DB_NAME charada_test)
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

const { DB_HOST = '127.0.0.1', DB_PORT = '5433', DB_NAME } = process.env;
// O PGlite só abre um banco que já existe: cria charada_test numa primeira abertura e reabre nele.
const dataDir = mkdtempSync(join(tmpdir(), 'charada-pglite-'));
const setup = await PGlite.create({ dataDir });
await setup.exec(`CREATE DATABASE ${DB_NAME}`);
await setup.close();
const db = await PGlite.create({ dataDir, database: DB_NAME });
// shortcut: o PGlite atende todas as conexões numa sessão só; testes de concorrência real pedem um Postgres de verdade.
const server = new PGLiteSocketServer({ db, host: DB_HOST, port: Number(DB_PORT), maxConnections: 20 });
await server.start();

const run = (args) => new Promise((resolve) => {
  spawn(process.execPath, ['--env-file=.env.test', ...args], { stdio: 'inherit' }).on('exit', (code) => resolve(code ?? 1));
});
let code = await run(['scripts/migrate.js', '--expect=test']);
if (code === 0) code = await run(['--test', '--test-concurrency=1', ...process.argv.slice(2)]);
await server.stop();
await db.close();
rmSync(dataDir, { recursive: true, force: true });
process.exit(code);
