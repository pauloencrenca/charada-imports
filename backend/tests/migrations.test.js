import test from 'node:test';
import assert from 'node:assert/strict';
import { loadMigrationFiles, diffMigrations, destructiveCommands } from '../src/config/migrations.js';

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

test('destructiveCommands: as migrações atuais não têm comando destrutivo', async () => {
  for (const f of await loadMigrationFiles()) assert.deepEqual(destructiveCommands(f.sql), [], f.name);
});

test('destructiveCommands: acusa DROP/TRUNCATE/DELETE e ignora ON DELETE, comentários e textos', () => {
  const sql = "-- DELETE aqui é comentário\nCREATE TABLE z (a INT, b TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'não DELETE',\n"
    + ' FOREIGN KEY (a) REFERENCES q(id) ON DELETE CASCADE);\n'
    + 'CREATE TRIGGER g BEFORE INSERT OR UPDATE ON z FOR EACH ROW EXECUTE FUNCTION f();';
  assert.deepEqual(destructiveCommands(sql), []);
  assert.deepEqual(destructiveCommands('ALTER TABLE x DROP COLUMN y; truncate t; DELETE FROM w;'), ['DROP', 'TRUNCATE', 'DELETE']);
});
