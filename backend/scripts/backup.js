// Backup SOMENTE LEITURA dos dados do banco do ambiente: grava backups/<banco>-<data>-manual.sql.
// Uso: npm run backup  |  npm run backup:prod (com as variáveis de produção carregadas)
import { env } from '../src/config/env.js';
import { backupDatabase } from '../src/config/backup.js';

try {
  const { file, counts } = await backupDatabase({
    host: env.DB_HOST, port: env.DB_PORT, user: env.DB_USER, password: env.DB_PASSWORD, database: env.DB_NAME,
  });
  console.log(`Backup gravado em ${file}`);
  console.table(counts);
} catch (err) {
  console.error('Backup falhou:', err.message);
  process.exit(1);
}
