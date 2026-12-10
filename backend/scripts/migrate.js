// Aplica as migrações (database/ddl/*.sql) em ordem, uma única vez cada.
// Segurança:
//  - Exige --expect=<ambiente> e só roda se coincidir com APP_ENV (impede, por exemplo,
//    rodar a migração de teste contra o banco de desenvolvimento ou de produção).
//  - Confere no servidor (SELECT current_database()) que a conexão está no banco de DB_NAME.
//  - NÃO cria bancos: eles são criados por você (veja o README).
//  - Recusa migração já aplicada que foi editada depois; usa lock do Postgres contra execuções simultâneas.
//  - Recusa migração pendente com DROP/TRUNCATE/DELETE/UPDATE/RENAME/REPLACE, a menos que você autorize
//    aquele arquivo com --allow-destructive=<arquivo.sql>.
//  - Fora dos testes, grava um backup dos dados em backups/ ANTES de aplicar qualquer coisa; sem backup, não aplica.
//  - Cada arquivo roda numa transação (o Postgres desfaz CREATE/ALTER): se falhar no meio, nada dele fica aplicado.
import { env } from '../src/config/env.js';
import { connectDb, dbConfig } from '../src/config/db.js';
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

let conn;
let exitCode = 0;
try {
  conn = await connectDb(dbConfig);

  const [[{ name: actual }]] = await conn.query('SELECT current_database() AS name');
  if (actual !== env.DB_NAME) throw new Error(`conectado ao banco "${actual}", mas DB_NAME é "${env.DB_NAME}". Nada foi aplicado.`);

  const [[lock]] = await conn.query("SELECT pg_try_advisory_lock(hashtext('charada_migrations')) AS got");
  if (lock.got !== true) throw new Error('Outra migração está em andamento.');

  await conn.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name VARCHAR(190) NOT NULL PRIMARY KEY,
    checksum CHAR(64) NOT NULL,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`);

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
    const { file, counts } = await backupDatabase(dbConfig, { reason: 'antes-da-migracao' });
    console.log(`Backup gravado em ${file} (${Object.values(counts).reduce((a, b) => a + b, 0)} registros).`);
  }

  for (const file of toApply) {
    console.log(`Aplicando ${file.name}...`);
    await conn.beginTransaction();
    try {
      await conn.query(file.sql);
      await conn.query('INSERT INTO schema_migrations (name, checksum) VALUES (?, ?)', [file.name, file.checksum]);
      await conn.commit();
    } catch (err) {
      await conn.rollback().catch(() => {});
      throw new Error(`${file.name} falhou e foi desfeita: ${err.message}. As migrações anteriores a ela ficaram aplicadas.`);
    }
  }
  console.log(toApply.length ? `${toApply.length} migração(ões) aplicada(s).` : 'Banco já está atualizado.');
  await conn.query("SELECT pg_advisory_unlock(hashtext('charada_migrations'))");
} catch (err) {
  exitCode = 1;
  if (err.code === '3D000') {
    console.error(`O banco "${env.DB_NAME}" não existe. Crie-o antes (veja o README).`);
  } else {
    console.error('Falha na migração:', err.message);
  }
} finally {
  if (conn) await conn.end().catch(() => {}); // libera a conexão em qualquer cenário
}
process.exit(exitCode);
