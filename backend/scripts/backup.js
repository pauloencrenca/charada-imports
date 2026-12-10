// Backup SOMENTE LEITURA dos dados do banco do ambiente: grava backups/<banco>-<data>-manual.sql.
// Uso: npm run backup  |  npm run backup:prod (com as variáveis de produção carregadas)
import { dbConfig } from '../src/config/db.js';
import { backupDatabase } from '../src/config/backup.js';

try {
  const { file, counts } = await backupDatabase(dbConfig);
  console.log(`Backup gravado em ${file}`);
  console.table(counts);
} catch (err) {
  console.error('Backup falhou:', err.message);
  process.exit(1);
}
