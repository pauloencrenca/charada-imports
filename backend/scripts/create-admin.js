// Cria a conta de admin (ou troca a senha de uma existente e desbloqueia).
// Uso:  npm run admin:create -- --email=voce@exemplo.com
// A senha é pedida no terminal (não fica no histórico de comandos nem em arquivo).
import { createInterface } from 'node:readline';
import { env } from '../src/config/env.js';
import { connectDb, dbConfig } from '../src/config/db.js';
import { hashPassword, MIN_PASSWORD_LENGTH } from '../src/utils/password.js';

const expected = process.argv.find((a) => a.startsWith('--expect='))?.split('=')[1];
if (expected !== env.APP_ENV) {
  console.error(`Recusado: este comando espera APP_ENV=${expected ?? '(não informado)'}, mas o ambiente carregado é ${env.APP_ENV}.`);
  process.exit(1);
}
const email = process.argv.find((a) => a.startsWith('--email='))?.slice(8).trim().toLowerCase();
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Informe o e-mail: npm run admin:create -- --email=voce@exemplo.com');
  process.exit(1);
}

// Lê linhas sem mostrar o que é digitado (só a pergunta aparece).
const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: Boolean(process.stdin.isTTY) });
rl._writeToOutput = () => {}; // não ecoa a digitação
const lines = rl[Symbol.asyncIterator]();
async function askHidden(question) {
  process.stdout.write(question);
  const { value } = await lines.next();
  process.stdout.write('\n');
  return value ?? '';
}

const password = await askHidden('Senha do admin: ');
const confirmation = await askHidden('Repita a senha: ');
rl.close();
if (password.length < MIN_PASSWORD_LENGTH) {
  console.error(`A senha precisa de pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`);
  process.exit(1);
}
if (password !== confirmation) {
  console.error('As senhas não conferem.');
  process.exit(1);
}

const conn = await connectDb(dbConfig);
try {
  const hash = await hashPassword(password);
  const [[r]] = await conn.query(
    `INSERT INTO admin_users (email, password_hash) VALUES (?, ?)
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, failed_logins = 0, locked_until = NULL, active = 1
     RETURNING id, (xmax = 0) AS inserted`, // xmax = 0: linha nova (não era atualização)
    [email, hash]
  );

  // Senha trocada: encerra as sessões abertas dessa conta.
  await conn.query('DELETE FROM admin_sessions WHERE admin_user_id = ?', [r.id]);
  await conn.query('DELETE FROM admin_login_attempts WHERE admin_user_id = ?', [r.id]); // desbloqueia todos os IPs
  await conn.query("INSERT INTO audit_logs (admin_user_id, action, entity, entity_id) VALUES (?, ?, 'admin_user', ?)",
    [r.id, r.inserted ? 'admin.create' : 'admin.password_reset', String(r.id)]);
  console.log(`${r.inserted ? 'Admin criado' : 'Senha atualizada'}: ${email} (banco ${env.DB_NAME}).`);
} finally {
  await conn.end();
}
