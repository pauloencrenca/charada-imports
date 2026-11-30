import './helpers/require-test-env.js'; // sempre o primeiro import
import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

// Sobe o servidor de verdade (processo filho) em situações de erro e confere que ele
// termina com código 1 e uma mensagem clara, em vez de travar ou mostrar um stack confuso.
async function runServer(extraEnv) {
  const child = spawn(process.execPath, ['src/server.js'], {
    env: { ...process.env, LOG_LEVEL: 'silent', ...extraEnv },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  let stderr = '';
  child.stderr.on('data', (d) => (stderr += d));
  try {
    const [code] = await once(child, 'exit');
    return { code, stderr };
  } finally {
    child.kill();
  }
}

test('porta já em uso: sai com código 1 e mensagem clara', { timeout: 20_000 }, async () => {
  const blocker = net.createServer().listen(0);
  await once(blocker, 'listening');
  try {
    const { code, stderr } = await runServer({ PORT: String(blocker.address().port) });
    assert.equal(code, 1);
    assert.match(stderr, /já está em uso/);
  } finally {
    blocker.close();
  }
});

test('senha do MySQL errada: sai com código 1 e mensagem clara', { timeout: 20_000 }, async () => {
  const { code, stderr } = await runServer({ PORT: '0', DB_PASSWORD: 'senha-errada-para-teste' });
  assert.equal(code, 1);
  assert.match(stderr, /conectar ao MySQL/);
});
