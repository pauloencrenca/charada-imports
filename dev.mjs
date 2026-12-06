// `npm run dev` na raiz: instala o que faltar e sobe API (3001) e site (3000) juntos. Ctrl+C encerra os dois.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, copyFileSync, statSync } from 'node:fs';

const run = (dir, args, opts) => spawn('npm', args, { cwd: dir, shell: true, ...opts });

for (const dir of ['backend', 'frontend']) {
  // Instala quando falta node_modules ou quando o package-lock mudou depois da última instalação (ex.: pacote novo no git pull).
  const stale = !existsSync(`${dir}/node_modules/.package-lock.json`)
    || statSync(`${dir}/package-lock.json`).mtimeMs > statSync(`${dir}/node_modules/.package-lock.json`).mtimeMs;
  if (stale) {
    console.log(`[${dir}] instalando dependências...`);
    if (spawnSync('npm', ['install'], { cwd: dir, shell: true, stdio: 'inherit' }).status !== 0) process.exit(1);
  }
}
// O .env do site só tem endereços públicos: dá para copiar sozinho. O do backend tem senha do MySQL: precisa ser editado.
if (!existsSync('frontend/.env.local')) copyFileSync('frontend/.env.example', 'frontend/.env.local');
if (!existsSync('backend/.env.development')) {
  console.error('[backend] falta backend/.env.development: copie backend/.env.example e preencha DB_USER/DB_PASSWORD (README, passo 3).');
}

// Aplica migrações novas do banco (só as que faltam; nunca apaga nada). Sem MySQL, o site sobe mesmo assim.
if (existsSync('backend/.env.development')) {
  spawnSync('npm', ['run', 'migrate'], { cwd: 'backend', shell: true, stdio: 'inherit' });
}

const children = ['backend', 'frontend'].map((dir) => {
  const child = run(dir, ['run', 'dev'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const prefix = (chunk) => chunk.toString().replace(/^(?=.)/gm, `[${dir}] `);
  child.stdout.on('data', (c) => process.stdout.write(prefix(c)));
  child.stderr.on('data', (c) => process.stderr.write(prefix(c)));
  // Se a API cair (ex.: MySQL desligado), o site continua no ar mostrando a vitrine sem produtos.
  child.on('exit', (code) => console.log(`[${dir}] encerrado (código ${code})`));
  return child;
});

for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { children.forEach((c) => c.kill(sig)); process.exit(0); });
