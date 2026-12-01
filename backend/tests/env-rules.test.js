import test from 'node:test';
import assert from 'node:assert/strict';
import { TEST_DATABASE, checkTestEnv, checkConnectedDatabase } from './helpers/env-rules.js';

const ok = { APP_ENV: 'test', DB_NAME: 'charada_test', DB_HOST: '127.0.0.1' };

test('ambiente de teste válido não tem problemas', () => {
  assert.deepEqual(checkTestEnv(ok), []);
  assert.equal(TEST_DATABASE, 'charada_test');
});

test('recusa APP_ENV diferente de test', () => {
  assert.equal(checkTestEnv({ ...ok, APP_ENV: 'development' }).length, 1);
  assert.equal(checkTestEnv({ ...ok, APP_ENV: 'production' }).length, 1);
});

test('recusa qualquer banco diferente de charada_test (inclusive outro_test)', () => {
  for (const name of ['charada_dev', 'outro_test', 'charada_test2', 'CHARADA_TEST', 'nexus']) {
    assert.ok(checkTestEnv({ ...ok, DB_NAME: name }).length >= 1, name);
  }
});

test('nexus recebe aviso específico', () => {
  assert.ok(checkTestEnv({ ...ok, DB_NAME: 'nexus' }).some((p) => p.includes('nexus')));
  assert.ok(checkConnectedDatabase('nexus').some((p) => p.includes('nexus')));
});

test('recusa MySQL remoto', () => {
  assert.ok(checkTestEnv({ ...ok, DB_HOST: 'db.exemplo.com' }).length >= 1);
});

test('conexão real: só charada_test é aceito', () => {
  assert.deepEqual(checkConnectedDatabase('charada_test'), []);
  assert.ok(checkConnectedDatabase('charada_dev').length >= 1);
  assert.ok(checkConnectedDatabase(null).length >= 1);
  assert.ok(checkConnectedDatabase(undefined).length >= 1);
});
