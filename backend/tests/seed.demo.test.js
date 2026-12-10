// Testes do seed de demonstração. NÃO tocam no banco: usam um dublê de conexão em memória
// e, nos testes do script, só cenários em que a trava recusa ANTES de conectar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import {
  DEMO_PREFIX, DEMO_BRANDS, DEMO_CATEGORIES, DEMO_PRODUCTS, DEMO_BANNERS, seedDemo, runDemoSeed,
} from '../src/seed/demoSeed.js';
import { slugify } from '../src/utils/slug.js';
import { isValidShoeSize } from '../src/domain/catalog.domain.js';

// ---------- dublê de conexão: entende só as consultas que o seed faz ----------
function fakeDb({ database = 'charada_dev', tables: initial = {}, lockFree = true } = {}) {
  const empty = { brands: [], categories: [], products: [], product_variants: [], home_banners: [] };
  let tables = structuredClone({ ...empty, ...initial });
  let snapshot = null;
  let nextId = 1000;
  const log = [];
  const conn = {
    log, ended: false,
    get tables() { return tables; },
    beginTransaction: async () => { snapshot = structuredClone(tables); },
    commit: async () => { snapshot = null; },
    rollback: async () => { tables = snapshot; snapshot = null; },
    end: async () => { conn.ended = true; },
    query: async (sql, params = []) => {
      log.push(sql);
      if (sql === 'SELECT current_database() AS name') return [[{ name: database }]];
      if (sql === 'SELECT pg_try_advisory_lock(hashtext(?)) AS got') return [[{ got: lockFree }]];
      if (sql === 'SELECT pg_advisory_unlock(hashtext(?))') return [[{}]];
      let m = sql.match(/^SELECT id, is_demo FROM (\w+) WHERE/);
      if (m) {
        const match = {
          brands: (r) => r.slug === params[0] || r.name === params[1],
          categories: (r) => r.slug === params[0] || r.name === params[1],
          products: (r) => r.slug === params[0],
          home_banners: (r) => r.title === params[0],
        }[m[1]];
        return [tables[m[1]].filter(match).map(({ id, is_demo }) => ({ id, is_demo }))];
      }
      if (sql.startsWith('SELECT size FROM product_variants')) {
        return [tables.product_variants.filter((v) => v.product_id === params[0]).map((v) => ({ size: v.size.toFixed(1) }))];
      }
      const returning = / RETURNING id$/.test(sql);
      m = sql.replace(/\s+/g, ' ').replace(/ RETURNING id$/, '').match(/^INSERT INTO (\w+) \(([^)]+)\) VALUES \(([^)]+)\)$/);
      if (m) {
        const cols = m[2].split(',').map((s) => s.trim());
        const args = [...params];
        const values = m[3].split(',').map((s) => s.trim()).map((v) => (v === '?' ? args.shift() : v === '1' ? 1 : v.replace(/'/g, '')));
        const row = { id: ++nextId, ...Object.fromEntries(cols.map((c, i) => [c, values[i]])) };
        if (m[1] === 'product_variants' && tables.product_variants.some((v) => v.sku === row.sku)) {
          throw Object.assign(new Error(`Duplicate entry '${row.sku}'`), { code: '23505' });
        }
        tables[m[1]].push(row);
        return returning ? [[{ id: row.id }]] : [[]];
      }
      throw new Error(`consulta inesperada no seed: ${sql}`);
    },
  };
  return conn;
}

const writes = (conn) => conn.log.filter((s) => /^\s*(INSERT|UPDATE|DELETE|TRUNCATE|DROP|ALTER)/i.test(s));
const countRows = (conn) => Object.fromEntries(Object.entries(conn.tables).map(([k, v]) => [k, v.length]));
const totalVariants = DEMO_PRODUCTS.reduce((n, p) => n + p.variants.length, 0);

const okEnv = { APP_ENV: 'development', DB_NAME: 'charada_dev', DB_HOST: '127.0.0.1', DB_PORT: 3306, DB_USER: 'u', DB_PASSWORD: 'p' };
const okArgv = ['--expect=development', '--confirm=charada_dev'];

// ---------- dados ----------
test('todos os dados de demonstração têm o prefixo [DEMO] e slug coerente', () => {
  for (const item of [...DEMO_BRANDS, ...DEMO_CATEGORIES, ...DEMO_PRODUCTS]) {
    assert.ok(item.name.startsWith(`${DEMO_PREFIX} `), item.name);
    assert.equal(item.slug, slugify(item.name));
    assert.ok(item.slug.startsWith('demo-'), item.slug);
  }
  for (const b of DEMO_BANNERS) assert.ok(b.title.startsWith(`${DEMO_PREFIX} `), b.title);
});

test('produtos respeitam as regras do banco (preço, promoção, tamanhos, SKU, marca e categoria)', () => {
  const skus = new Set();
  for (const p of DEMO_PRODUCTS) {
    assert.ok(Number.isInteger(p.price) && p.price > 0, p.name);
    if (p.promo !== null) assert.ok(Number.isInteger(p.promo) && p.promo > 0 && p.promo < p.price, p.name);
    assert.ok(DEMO_BRANDS.some((b) => b.name === p.brand), p.brand);
    assert.ok(DEMO_CATEGORIES.some((c) => c.name === p.category), p.category);
    assert.ok(p.variants.length > 0);
    for (const v of p.variants) {
      assert.ok(isValidShoeSize(v.size), `${p.name} ${v.size}`);
      assert.ok(Number.isInteger(v.stock) && v.stock >= 0);
      assert.ok(v.sku.startsWith('DEMO-') && v.sku.length <= 64, v.sku);
      assert.ok(!skus.has(v.sku), `SKU repetido: ${v.sku}`);
      skus.add(v.sku);
    }
  }
});

// ---------- seedDemo ----------
test('primeira execução insere tudo com is_demo = 1, numa transação', async () => {
  const conn = fakeDb();
  const created = await seedDemo(conn);
  assert.deepEqual(created, {
    brands: DEMO_BRANDS.length, categories: DEMO_CATEGORIES.length, products: DEMO_PRODUCTS.length,
    variants: totalVariants, banners: DEMO_BANNERS.length,
  });
  for (const t of ['brands', 'categories', 'products', 'home_banners']) {
    assert.ok(conn.tables[t].every((r) => r.is_demo === 1), t);
  }
  const demoProductIds = new Set(conn.tables.products.map((p) => p.id));
  assert.ok(conn.tables.product_variants.every((v) => demoProductIds.has(v.product_id)));
  assert.ok(conn.tables.products.every((p) => p.status === 'active'));
  assert.ok(!conn.log.some((s) => /^\s*(UPDATE|DELETE|TRUNCATE)/i.test(s)), 'seed só faz SELECT e INSERT');
});

test('execução repetida é idempotente: não insere nem duplica nada', async () => {
  const conn = fakeDb();
  await seedDemo(conn);
  const before = countRows(conn);
  const insertsBefore = writes(conn).length;
  const created = await seedDemo(conn);
  assert.deepEqual(created, { brands: 0, categories: 0, products: 0, variants: 0, banners: 0 });
  assert.deepEqual(countRows(conn), before);
  assert.equal(writes(conn).length, insertsBefore);
});

test('completa só o que falta (ex.: um tamanho removido manualmente)', async () => {
  const conn = fakeDb();
  await seedDemo(conn);
  conn.tables.product_variants.pop();
  const created = await seedDemo(conn);
  assert.equal(created.variants, 1);
  assert.equal(created.products, 0);
  assert.equal(conn.tables.product_variants.length, totalVariants);
});

test('dado REAL com o mesmo slug: aborta, desfaz tudo e não toca no registro real', async () => {
  const real = { id: 1, name: 'Aurora', slug: DEMO_BRANDS[0].slug, is_demo: 0 };
  const conn = fakeDb({ tables: { brands: [real] } });
  await assert.rejects(seedDemo(conn), /REAL/);
  assert.deepEqual(conn.tables.brands, [real]);
  assert.deepEqual(countRows(conn), { brands: 1, categories: 0, products: 0, product_variants: 0, home_banners: 0 });
});

test('produto REAL com slug de demonstração: aborta e desfaz marcas/categorias já inseridas', async () => {
  const real = { id: 1, name: 'Real', slug: DEMO_PRODUCTS[2].slug, is_demo: 0 };
  const conn = fakeDb({ tables: { products: [real] } });
  await assert.rejects(seedDemo(conn), /REAL/);
  assert.deepEqual(countRows(conn), { brands: 0, categories: 0, products: 1, product_variants: 0, home_banners: 0 });
});

test('SKU já usado por variante real: erro de duplicidade e ROLLBACK completo', async () => {
  const sku = DEMO_PRODUCTS[0].variants[0].sku;
  const conn = fakeDb({ tables: { product_variants: [{ id: 1, product_id: 1, size: 40, sku }] } });
  await assert.rejects(seedDemo(conn), (e) => e.code === '23505');
  assert.deepEqual(countRows(conn), { brands: 0, categories: 0, products: 0, product_variants: 1, home_banners: 0 });
});

test('outro seed em andamento (lock ocupado): recusa sem gravar nem abrir transação', async () => {
  const conn = fakeDb({ lockFree: false });
  await assert.rejects(seedDemo(conn), /em andamento/);
  assert.deepEqual(conn.log, ['SELECT pg_try_advisory_lock(hashtext(?)) AS got']);
});

test('o lock é liberado ao terminar, com sucesso ou com erro', async () => {
  const ok = fakeDb();
  await seedDemo(ok);
  assert.equal(ok.log.at(-1), 'SELECT pg_advisory_unlock(hashtext(?))');
  const fail = fakeDb({ tables: { brands: [{ id: 1, name: 'x', slug: DEMO_BRANDS[0].slug, is_demo: 0 }] } });
  await assert.rejects(seedDemo(fail), /REAL/);
  assert.equal(fail.log.at(-1), 'SELECT pg_advisory_unlock(hashtext(?))');
});

// ---------- runDemoSeed: sempre pela trava ----------
test('runDemoSeed: caminho feliz confere SELECT current_database() antes de gravar e fecha a conexão', async () => {
  const conn = fakeDb();
  const created = await runDemoSeed({ env: okEnv, argv: okArgv, connect: async () => conn });
  assert.equal(created.products, DEMO_PRODUCTS.length);
  assert.equal(conn.log[0], 'SELECT current_database() AS name');
  assert.equal(conn.ended, true);
});

const refusals = [
  ['APP_ENV=test', { ...okEnv, APP_ENV: 'test' }, okArgv, /APP_ENV/],
  ['APP_ENV=production', { ...okEnv, APP_ENV: 'production' }, okArgv, /APP_ENV/],
  ['banco nexus', { ...okEnv, DB_NAME: 'nexus' }, ['--expect=development', '--confirm=nexus'], /protegido/],
  ['banco sem _dev', { ...okEnv, DB_NAME: 'charada' }, ['--expect=development', '--confirm=charada'], /_dev/],
  ['banco de teste', { ...okEnv, DB_NAME: 'charada_test' }, ['--expect=development', '--confirm=charada_test'], /_dev/],
  ['banco remoto', { ...okEnv, DB_HOST: 'db.exemplo.com' }, okArgv, /local/],
  ['sem --confirm', okEnv, ['--expect=development'], /--confirm/],
  ['--confirm de outro banco', okEnv, ['--expect=development', '--confirm=outro_dev'], /--confirm/],
  ['sem --expect', okEnv, ['--confirm=charada_dev'], /--expect/],
];
for (const [name, env, argv, msg] of refusals) {
  test(`runDemoSeed recusa (${name}) sem sequer conectar`, async () => {
    let connected = false;
    await assert.rejects(runDemoSeed({ env, argv, connect: async () => { connected = true; return fakeDb(); } }), msg);
    assert.equal(connected, false);
  });
}

for (const actual of ['nexus', 'charada_test', 'outro_dev', null]) {
  test(`runDemoSeed recusa quando SELECT current_database() responde ${actual}: nenhuma escrita`, async () => {
    const conn = fakeDb({ database: actual });
    await assert.rejects(runDemoSeed({ env: okEnv, argv: okArgv, connect: async () => conn }), /banco conectado/);
    assert.deepEqual(conn.log, ['SELECT current_database() AS name']);
    assert.equal(conn.ended, true);
  });
}

// ---------- o script de verdade (processo filho), só em cenários recusados antes de conectar ----------
async function runScript(args, extraEnv) {
  const child = spawn(process.execPath, ['scripts/seed-demo.js', ...args], {
    env: { ...process.env, ...extraEnv }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  child.stdout.on('data', (d) => (out += d));
  child.stderr.on('data', (d) => (out += d));
  const [code] = await once(child, 'exit');
  return { code, out };
}

test('script recusa no ambiente de teste (sai com 1, sem conectar)', { timeout: 20_000 }, async () => {
  const { code, out } = await runScript(['--expect=development', '--confirm=charada_test'], { APP_ENV: 'test', DB_NAME: 'charada_test' });
  assert.equal(code, 1);
  assert.match(out, /Seed recusado/);
});

test('script recusa em development sem --confirm (sai com 1, sem conectar)', { timeout: 20_000 }, async () => {
  const { code, out } = await runScript(['--expect=development'], { APP_ENV: 'development', DB_NAME: 'charada_dev', DB_HOST: '127.0.0.1' });
  assert.equal(code, 1);
  assert.match(out, /--confirm=charada_dev/);
});
