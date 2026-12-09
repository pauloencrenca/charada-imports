// Aplica as migrações (database/ddl/*.sql) em ordem, uma única vez cada.
// Segurança:
//  - Exige --expect=<ambiente> e só roda se coincidir com APP_ENV (impede, por exemplo,
//    rodar a migração de teste contra o banco de desenvolvimento ou de produção).
//  - Confere no servidor (SELECT DATABASE()) que a conexão está no banco de DB_NAME.
//  - NÃO cria bancos: eles são criados por você (veja o README), com um usuário limitado.
//  - Recusa migração já aplicada que foi editada depois; usa lock do MySQL contra execuções simultâneas.
//  - Recusa migração pendente com DROP/TRUNCATE/DELETE/UPDATE/RENAME/REPLACE, a menos que você autorize
//    aquele arquivo com --allow-destructive=<arquivo.sql>.
//  - Fora dos testes, grava um backup dos dados em backups/ ANTES de aplicar qualquer coisa; sem backup, não aplica.
//  - O MySQL não desfaz CREATE/ALTER em caso de erro: se um arquivo falhar no meio, o backup é o ponto de volta.
import mysql from 'mysql2/promise';
import { env } from '../src/config/env.js';
import { loadMigrationFiles, diffMigrations, destructiveCommands } from '../src/config/migrations.js';
import { backupDatabase } from '../src/config/backup.js';

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const expected = arg('expect');
if (!expected) {
  console.error('Informe o ambiente: --expect=development | test | production');
  process.exit(1);
}
if (expected !== env.APP_ENV) {
  console.error(`Recusado: este comando espera APP_ENV=${expected}, mas o ambiente carregado é ${env.APP_ENV}.`);
  process.exit(1);
}

const options = { host: env.DB_HOST, port: env.DB_PORT, user: env.DB_USER, password: env.DB_PASSWORD, database: env.DB_NAME };
let conn;
let exitCode = 0;
try {
  conn = await mysql.createConnection({ ...options, multipleStatements: true }); // um arquivo .sql tem vários comandos

  const [[{ name: actual }]] = await conn.query('SELECT DATABASE() AS name');
  if (actual !== env.DB_NAME) throw new Error(`conectado ao banco "${actual}", mas DB_NAME é "${env.DB_NAME}". Nada foi aplicado.`);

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

  const toApply = files.filter((f) => pending.includes(f.name));
  const blocked = toApply
    .map((f) => ({ name: f.name, cmds: destructiveCommands(f.sql) }))
    .filter((f) => f.cmds.length && arg('allow-destructive') !== f.name);
  if (blocked.length) {
    throw new Error(`migração destrutiva bloqueada: ${blocked.map((f) => `${f.name} (${f.cmds.join(', ')})`).join('; ')}. `
      + 'Confira o arquivo e, se for isso mesmo, rode de novo com --allow-destructive=<arquivo.sql>. Nada foi aplicado.');
  }

  if (toApply.length && env.APP_ENV !== 'test') {
    const { file, counts } = await backupDatabase(options, { reason: 'antes-da-migracao' });
    console.log(`Backup gravado em ${file} (${Object.values(counts).reduce((a, b) => a + b, 0)} registros).`);
  }

  for (const file of toApply) {
    console.log(`Aplicando ${file.name}...`);
    try {
      await conn.query(file.sql);
    } catch (err) {
      throw new Error(`${file.name} falhou: ${err.message}. As migrações anteriores a ela ficaram aplicadas; esta pode ter ficado pela metade (o backup em backups/ é o ponto de volta).`);
    }
    await conn.query('INSERT INTO schema_migrations (name, checksum) VALUES (?, ?)', [file.name, file.checksum]);
  }
  console.log(toApply.length ? `${toApply.length} migração(ões) aplicada(s).` : 'Banco já está atualizado.');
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
