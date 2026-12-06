// Importa fotos de produtos a partir de uma pasta (uma subpasta por produto, com o slug como nome).
// Uso:  npm run photos:import -- --dir="C:\Fotos\produtos" --admin=voce@exemplo.com
import { stat } from 'node:fs/promises';
import { env } from '../src/config/env.js';
import { db } from '../src/config/db.js';
import { importPhotoFolders } from '../src/app/photoImport.app.js';
import { isCloudinaryConfigured } from '../src/domain/externalProxy/cloudinary.proxy.js';

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const expected = arg('expect');
if (expected !== env.APP_ENV) {
  console.error(`Recusado: este comando espera APP_ENV=${expected ?? '(não informado)'}, mas o ambiente carregado é ${env.APP_ENV}.`);
  process.exit(1);
}
const dir = arg('dir');
if (!dir || !(await stat(dir).catch(() => null))?.isDirectory()) {
  console.error('Informe a pasta: npm run photos:import -- --dir="C:\\Fotos\\produtos" --admin=voce@exemplo.com');
  process.exit(1);
}

if (!isCloudinaryConfigured()) {
  console.error('Configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY e CLOUDINARY_API_SECRET no .env antes de importar.');
  process.exit(1);
}

let exitCode = 0;
try {
  // A auditoria registra QUEM importou (conta de admin existente).
  const [[admin]] = await db.query('SELECT id FROM admin_users WHERE email = ? AND active = 1', [String(arg('admin') ?? '').toLowerCase()]);
  if (!admin) throw new Error('Informe --admin= com o e-mail de uma conta de admin ativa');
  const s = await importPhotoFolders(dir, { adminId: admin.id, ip: 'importacao-pasta' });
  console.log(`\nEnviadas: ${s.uploaded} · já existiam (puladas): ${s.skipped} · com erro: ${s.failed.length}`);
  if (s.failed.length) console.log(`Com erro:\n- ${s.failed.join('\n- ')}`);
  if (s.unknownFolders.length) console.log(`Pastas sem produto com esse slug (ignoradas):\n- ${s.unknownFolders.join('\n- ')}`);
  if (s.failed.length) exitCode = 1;
} catch (err) {
  console.error(`Erro: ${err.message}`);
  exitCode = 1;
} finally {
  await db.end();
}
process.exit(exitCode);
