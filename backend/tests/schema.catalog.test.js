import { assertPoolIsTestDatabase } from './helpers/require-test-env.js'; // sempre o primeiro import
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { db } from '../src/config/db.js';
import { escapeLike } from '../src/utils/sql.js';

// Confere o banco do pool ANTES de qualquer escrita. Se falhar, o arquivo não executa nenhum teste.
await assertPoolIsTestDatabase(db);

// Prova que o BANCO (e não só o código) impede dados inválidos. Roda só em charada_test.
// Códigos SQLSTATE do Postgres. Em DELETE do pai, RESTRICT responde 23001 e NO ACTION 23503.
const CHECK = '23514', DUP = '23505', FK_PARENT = ['23001', '23503'];
const TAG = `zz_test_${process.pid}_${Date.now()}`;
const created = { brand: 0, category: 0, products: [] };

const fails = (promise, code) => assert.rejects(promise, (err) => [code].flat().includes(err.code));

async function newProduct(suffix, extra = {}) {
  const row = { price_cents: 10000, status: 'active', ...extra };
  const [[r]] = await db.query(
    'INSERT INTO products (name, slug, brand_id, category_id, price_cents, promo_price_cents, status, is_demo) VALUES (?,?,?,?,?,?,?,1) RETURNING id',
    [`${TAG} ${suffix}`, `${TAG}-${suffix}`, created.brand, created.category, row.price_cents, row.promo_price_cents ?? null, row.status]
  );
  created.products.push(r.id);
  return r.id;
}

before(async () => {
  created.brand = (await db.query('INSERT INTO brands (name, slug, is_demo) VALUES (?,?,1) RETURNING id', [TAG, TAG]))[0][0].id;
  created.category = (await db.query('INSERT INTO categories (name, slug, is_demo) VALUES (?,?,1) RETURNING id', [TAG, TAG]))[0][0].id;
});

after(async () => {
  // Limpa SOMENTE o que ESTE teste criou: sempre com filtro por id E pelo prefixo único (TAG).
  // Nunca há TRUNCATE nem DELETE sem WHERE. Filhos antes dos pais. O pool é encerrado de qualquer forma.
  try {
    const ids = created.products;
    if (ids.length > 0) {
      await db.query('DELETE FROM product_variants WHERE product_id = ANY(?)', [ids]); // pertencem aos produtos acima
      await db.query('DELETE FROM product_images WHERE product_id = ANY(?)', [ids]);
      await db.query('DELETE FROM products WHERE id = ANY(?) AND slug LIKE ?', [ids, `${escapeLike(TAG)}%`]);
    }
    if (created.category) await db.query('DELETE FROM categories WHERE id = ? AND name = ?', [created.category, TAG]);
    if (created.brand) await db.query('DELETE FROM brands WHERE id = ? AND name = ?', [created.brand, TAG]);
  } finally {
    await db.end();
  }
});

test('as migrações 002 e 003 criaram as tabelas', async () => {
  const [rows] = await db.query(
    `SELECT table_name AS name FROM information_schema.tables WHERE table_schema = current_schema()
     AND table_name IN ('brands','categories','products','product_images','product_variants','home_banners')`
  );
  assert.equal(rows.length, 6);
});

test('produto: preço zero e promoção >= preço são rejeitados', async () => {
  await fails(newProduct('zero', { price_cents: 0 }), CHECK);
  await fails(newProduct('promo', { price_cents: 10000, promo_price_cents: 10000 }), CHECK);
});

test('slug é único mesmo quando o produto original foi excluído logicamente', async () => {
  const id = await newProduct('dup');
  await db.query('UPDATE products SET deleted_at = NOW() WHERE id = ?', [id]);
  await fails(newProduct('dup'), DUP);
});

test('variante: estoque/reserva negativos e reserva > estoque são rejeitados', async () => {
  const pid = await newProduct('estoque');
  const ins = (size, stock, reserved) =>
    db.query('INSERT INTO product_variants (product_id, size, stock_qty, reserved_qty) VALUES (?,?,?,?)', [pid, size, stock, reserved]);
  await fails(ins(40, -1, 0), CHECK);
  await fails(ins(41, 5, -1), CHECK);
  await fails(ins(42, 2, 3), CHECK);
});

test('available_qty = estoque - reservas (0 significa indisponível)', async () => {
  const pid = await newProduct('disponivel');
  await db.query('INSERT INTO product_variants (product_id, size, stock_qty, reserved_qty) VALUES (?,?,?,?), (?,?,?,?)', [pid, 40, 5, 2, pid, 41, 2, 2]);
  const [rows] = await db.query('SELECT size, available_qty FROM product_variants WHERE product_id = ? ORDER BY size', [pid]);
  assert.deepEqual(rows.map((r) => [Number(r.size), r.available_qty]), [[40, 3], [41, 0]]);
});

test('tamanho: 40,5 vale; 40,3 e fora da faixa não; repetido no mesmo produto não', async () => {
  const pid = await newProduct('tamanho');
  const ins = (size) => db.query('INSERT INTO product_variants (product_id, size, stock_qty) VALUES (?,?,1)', [pid, size]);
  await ins(40.5);
  await fails(ins(40.3), CHECK);
  await fails(ins(10), CHECK);
  await fails(ins(40.5), DUP);
});

test('imagem sem texto alternativo é rejeitada', async () => {
  const pid = await newProduct('imagem');
  const ins = (alt) => db.query('INSERT INTO product_images (product_id, public_id, url, alt_text) VALUES (?,?,?,?)', [pid, 'a/b', 'https://res.cloudinary.com/x/a.jpg', alt]);
  await fails(ins(''), CHECK);
  await ins('Vista lateral');
});

test('banner com imagem exige texto alternativo', async () => {
  await fails(db.query('INSERT INTO home_banners (title, image_url, is_demo) VALUES (?,?,1)', [TAG, 'https://res.cloudinary.com/x/a.jpg']), CHECK);
});

test('marca ou categoria em uso não podem ser apagadas (RESTRICT)', async () => {
  await newProduct('fk');
  await fails(db.query('DELETE FROM brands WHERE id = ?', [created.brand]), FK_PARENT);
  await fails(db.query('DELETE FROM categories WHERE id = ?', [created.category]), FK_PARENT);
});
