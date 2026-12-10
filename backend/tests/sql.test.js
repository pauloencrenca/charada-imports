import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeLike, searchPattern, searchSql, insertSql, setSql, isDuplicateKeyError, isDeadlockError } from '../src/utils/sql.js';
import { toPgPlaceholders } from '../src/config/db.js';

test('escapeLike neutraliza curingas do LIKE', () => {
  assert.equal(escapeLike('100%_off'), '100\\%\\_off');
  assert.equal(escapeLike('a\\b'), 'a\\\\b');
  assert.equal(escapeLike('normal'), 'normal');
});

test('searchPattern tira acentos e neutraliza curingas; searchSql compara sem acento', () => {
  assert.equal(searchPattern('Tênis Ação 50%'), '%Tenis Acao 50\\%%');
  assert.match(searchSql('p.name'), /^translate\(p\.name, '[^']+', '[^']+'\) ILIKE \?$/);
});

test('detecção de erros do Postgres', () => {
  assert.equal(isDuplicateKeyError({ code: '23505' }), true);
  assert.equal(isDuplicateKeyError(new Error('x')), false);
  assert.equal(isDeadlockError({ code: '40P01' }), true);
  assert.equal(isDeadlockError(null), false);
});

test('"?" vira $1, $2... mas não dentro de textos entre aspas', () => {
  assert.equal(toPgPlaceholders("SELECT ? , 'a?b', 'it''s?' , ?"), "SELECT $1 , 'a?b', 'it''s?' , $2");
});

test('insertSql e setSql montam colunas fixas com valores como parâmetros', () => {
  assert.deepEqual(insertSql('t', { a: 1, b: null }), ['INSERT INTO t (a, b) VALUES (?, ?) RETURNING id', [1, null]]);
  assert.equal(setSql({ a: 1, b: 2 }), 'a = ?, b = ?');
});
