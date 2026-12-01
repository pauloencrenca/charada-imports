// Cria a conta de admin (ou troca a senha de uma existente e desbloqueia).
// Uso:  npm run admin:create -- --email=voce@exemplo.com
// A senha é pedida no terminal (não fica no histórico de comandos nem em arquivo).
import mysql from 'mysql2/promise';
import { createInterface } from 'node:readline';
import { env } from '../src/config/env.js';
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

const conn = await mysql.createConnection({
  host: env.DB_HOST, port: env.DB_PORT, user: env.DB_USER, password: env.DB_PASSWORD, database: env.DB_NAME,
});
try {
  const hash = await hashPassword(password);
  const [r] = await conn.query(
    `INSERT INTO admin_users (email, password_hash) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), failed_logins = 0, locked_until = NULL, active = 1`,
    [email, hash]
  );
  const [[row]] = await conn.query('SELECT id FROM admin_users WHERE email = ?', [email]);
  // Senha trocada: encerra as sessões abertas dessa conta.
  await conn.query('DELETE FROM admin_sessions WHERE admin_user_id = ?', [row.id]);
  await conn.query('DELETE FROM admin_login_attempts WHERE admin_user_id = ?', [row.id]); // desbloqueia todos os IPs
  await conn.query("INSERT INTO audit_logs (admin_user_id, action, entity, entity_id) VALUES (?, ?, 'admin_user', ?)",
    [row.id, r.affectedRows === 1 ? 'admin.create' : 'admin.password_reset', String(row.id)]);
  console.log(`${r.affectedRows === 1 ? 'Admin criado' : 'Senha atualizada'}: ${email} (banco ${env.DB_NAME}).`);
} finally {
  await conn.end();
}
