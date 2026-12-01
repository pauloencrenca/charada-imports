// Confere só os NOMES das variáveis dos arquivos .env* (nunca os valores).
// Um nome digitado errado (ex.: LOGLEVEL em vez de LOG_LEVEL) seria ignorado em silêncio pelo env.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const keysOf = (file) =>
  readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
    .split(/\r?\n/)
    .map((line) => line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/)?.[1])
    .filter(Boolean)
    .sort();

const envFiles = readdirSync(new URL('..', import.meta.url)).filter((f) => f.startsWith('.env'));
const expected = keysOf('.env.example');

test('.env.example usa LOG_LEVEL (e não LOGLEVEL)', () => {
  assert.ok(expected.includes('LOG_LEVEL'));
  assert.ok(!expected.includes('LOGLEVEL'));
});

for (const file of envFiles) {
  test(`${file} tem exatamente as mesmas variáveis do .env.example`, () => {
    assert.deepEqual(keysOf(file), expected);
  });
}
