import test from 'node:test';
import assert from 'node:assert/strict';
import { loadMigrationFiles, diffMigrations } from '../src/config/migrations.js';

test('lê as migrações em ordem, com checksum sha256', async () => {
  const files = await loadMigrationFiles();
  assert.ok(files.length >= 1);
  assert.equal(files[0].name, '001_base.sql');
  assert.match(files[0].checksum, /^[0-9a-f]{64}$/);
  const names = files.map((f) => f.name);
  assert.deepEqual(names, [...names].sort());
});

const required = [{ name: '001', checksum: 'a' }, { name: '002', checksum: 'b' }];

test('diffMigrations: tudo aplicado', () => {
  assert.deepEqual(diffMigrations(required, required), { pending: [], changed: [] });
});

test('diffMigrations: detecta migração pendente', () => {
  assert.deepEqual(diffMigrations(required, [required[0]]), { pending: ['002'], changed: [] });
});

test('diffMigrations: sem nenhuma aplicada (tabela vazia ou ausente) tudo é pendente', () => {
  assert.deepEqual(diffMigrations(required, []).pending, ['001', '002']);
});

test('diffMigrations: detecta migração alterada depois de aplicada', () => {
  const applied = [{ name: '001', checksum: 'a' }, { name: '002', checksum: 'OUTRO' }];
  assert.deepEqual(diffMigrations(required, applied), { pending: [], changed: ['002'] });
});
