import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeLike, isDuplicateKeyError, isDeadlockError } from '../src/utils/sql.js';

test('escapeLike neutraliza curingas do LIKE', () => {
  assert.equal(escapeLike('100%_off'), '100\\%\\_off');
  assert.equal(escapeLike('a\\b'), 'a\\\\b');
  assert.equal(escapeLike('normal'), 'normal');
});

test('detecção de erros do MySQL', () => {
  assert.equal(isDuplicateKeyError({ errno: 1062 }), true);
  assert.equal(isDuplicateKeyError({ code: 'ER_DUP_ENTRY' }), true);
  assert.equal(isDuplicateKeyError(new Error('x')), false);
  assert.equal(isDeadlockError({ errno: 1213 }), true);
  assert.equal(isDeadlockError(null), false);
});
