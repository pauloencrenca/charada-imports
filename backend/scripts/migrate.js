// Aplica as migrações (database/migrations/*.sql) em ordem, uma única vez cada.
// Segurança:
//  - Exige --expect=<ambiente> e só roda se coincidir com APP_ENV (impede, por exemplo,
//    rodar a migração de teste contra o banco de desenvolvimento ou de produção).
//  - NÃO cria bancos: eles são criados por você (veja o README), com um usuário limitado.
//  - Recusa migração já aplicada que foi editada depois; usa lock do MySQL contra execuções simultâneas.
import mysql from 'mysql2/promise';
import { env } from '../src/config/env.js';
import { loadMigrationFiles, diffMigrations } from '../src/config/migrations.js';

const expected = process.argv.find((a) => a.startsWith('--expect='))?.split('=')[1];
if (!expected) {
  console.error('Informe o ambiente: --expect=development | test | production');
  process.exit(1);
}
if (expected !== env.APP_ENV) {
  console.error(`Recusado: este comando espera APP_ENV=${expected}, mas o ambiente carregado é ${env.APP_ENV}.`);
  process.exit(1);
}

let conn;
let exitCode = 0;
try {
  conn = await mysql.createConnection({
    host: env.DB_HOST, port: env.DB_PORT, user: env.DB_USER, password: env.DB_PASSWORD,
    database: env.DB_NAME, multipleStatements: true, // um arquivo .sql tem vários comandos
  });

  const [[lock]] = await conn.query("SELECT GET_LOCK('charada_migrations', 30) AS got");
  if (Number(lock.got) !== 1) throw new Error('Outra migração está em andamento.');

  await conn.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name VARCHAR(190) NOT NULL PRIMARY KEY,
    checksum CHAR(64) NOT NULL,
    applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  const files = await loadMigrationFiles();
  const [applied] = await conn.query('SELECT name, checksum FROM schema_migrations');
  const { pending, changed } = diffMigrations(files, applied);
  if (changed.length) throw new Error(`Migração(ões) já aplicada(s) e depois alterada(s): ${changed.join(', ')}. Crie uma nova migração.`);

  for (const file of files.filter((f) => pending.includes(f.name))) {
    console.log(`Aplicando ${file.name}...`);
    await conn.query(file.sql);
    await conn.query('INSERT INTO schema_migrations (name, checksum) VALUES (?, ?)', [file.name, file.checksum]);
  }
  console.log(pending.length ? `${pending.length} migração(ões) aplicada(s).` : 'Banco já está atualizado.');
  await conn.query("SELECT RELEASE_LOCK('charada_migrations')");
} catch (err) {
  exitCode = 1;
  if (err.code === 'ER_BAD_DB_ERROR') {
    console.error(`O banco "${env.DB_NAME}" não existe. Crie-o antes (veja o README, seção MySQL).`);
  } else {
    console.error('Falha na migração:', err.message);
  }
} finally {
  if (conn) await conn.end().catch(() => {}); // libera a conexão em qualquer cenário
}
process.exit(exitCode);
