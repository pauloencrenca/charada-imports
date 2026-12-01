import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword } from '../src/utils/password.js';

test('hash de senha confere só com a senha certa e usa sal aleatório', async () => {
  const hash = await hashPassword('minha-senha-123');
  assert.match(hash, /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
  assert.equal(await verifyPassword('minha-senha-123', hash), true);
  assert.equal(await verifyPassword('outra', hash), false);
  assert.notEqual(await hashPassword('minha-senha-123'), hash);
});

test('hash em formato desconhecido nunca confere', async () => {
  for (const bad of [null, '', 'texto-puro', 'bcrypt$a$b', 'scrypt$00$00']) {
    assert.equal(await verifyPassword('x', bad), false);
  }
});
