import { assertPoolIsTestDatabase } from './helpers/require-test-env.js'; // sempre o primeiro import
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { db } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { escapeLike, insertSql } from '../src/utils/sql.js';
import { listProducts, listBanners, listBrands } from '../src/app/catalog.app.js';

// Confere o banco do pool ANTES de qualquer escrita. Se falhar, o arquivo não executa nenhum teste.
await assertPoolIsTestDatabase(db);

// API pública do catálogo contra o Postgres de testes (charada_test). Todas as consultas de listagem
// filtram pela categoria criada aqui, então outros dados do banco não interferem.
const app = createApp();
const TAG = `zz-test-${process.pid}-${Date.now()}`;
const CAT = `${TAG}-cat`;
const created = { brands: [], categories: [], products: [], banners: [] };
const past = new Date(Date.now() - 86_400_000);
const future = new Date(Date.now() + 86_400_000);

async function insert(table, row) {
  const [[r]] = await db.query(...insertSql(table, row));
  return r.id;
}
async function product(suffix, extra = {}) {
  const id = await insert('products', {
    name: `${TAG} ${suffix}`, slug: `${TAG}-${suffix}`, brand_id: created.brands[0], category_id: created.categories[0],
    price_cents: 10000, status: 'active', is_demo: 0, ...extra,
  });
  created.products.push(id);
  return id;
}
const list = (qs = '') => request(app).get(`/api/catalog/products?categoria=${CAT}${qs}`);
const names = (res) => res.body.items.map((i) => i.name.replace(`${TAG} `, ''));

before(async () => {
  created.brands.push(await insert('brands', { name: TAG, slug: `${TAG}-marca`, is_demo: 0 }));
  created.categories.push(await insert('categories', { name: TAG, slug: CAT, is_demo: 0 }));
  created.categories.push(await insert('categories', { name: `${TAG} off`, slug: `${TAG}-off`, active: 0, is_demo: 0 }));
  created.categories.push(await insert('categories', { name: `${TAG} vazia`, slug: `${TAG}-vazia`, is_demo: 0 }));

  const a = await product('a', { price_cents: 10000 });
  await insert('product_variants', { product_id: a, size: 40, stock_qty: 2 });
  await insert('product_variants', { product_id: a, size: 41, stock_qty: 0 });
  await insert('product_images', { product_id: a, public_id: `${TAG}/a`, url: 'https://res.cloudinary.com/demo/a.jpg', alt_text: 'Tênis A de lado' });

  const b = await product('b', { price_cents: 20000, promo_price_cents: 15000 }); // promoção sem datas: vale
  await insert('product_variants', { product_id: b, size: 42, stock_qty: 1, reserved_qty: 1 }); // tudo reservado

  const c = await product('c', { price_cents: 30000, promo_price_cents: 5000, promo_ends_at: past }); // promoção vencida
  await insert('product_variants', { product_id: c, size: 40.5, stock_qty: 3 });

  await product('h', { price_cents: 12000, promo_price_cents: 9000, promo_starts_at: future, is_demo: 1 }); // promoção futura

  await product('rascunho', { status: 'draft' });
  await product('excluido', { deleted_at: past });
  await product('cat-off', { category_id: created.categories[1] });

  // Marcas e famílias extras (fora da categoria CAT, para não mexer nas contagens acima)
  created.brands.push(await insert('brands', { name: `${TAG} marca2`, slug: `${TAG}-marca2`, is_demo: 0 }));
  created.brands.push(await insert('brands', { name: `${TAG} marca off`, slug: `${TAG}-marca-off`, active: 0, is_demo: 0 }));
  created.brands.push(await insert('brands', { name: `${TAG} marca vazia`, slug: `${TAG}-marca-vazia`, is_demo: 0 }));
  created.brands.push(await insert('brands', { name: `${TAG} marca demo`, slug: `${TAG}-marca-demo`, is_demo: 1 }));
  created.categories.push(await insert('categories', { name: `${TAG} Família2`, slug: `${TAG}-familia2`, is_demo: 0 }));
  await product('m2', { brand_id: created.brands[1], category_id: created.categories[3] });
  await product('m-off', { brand_id: created.brands[2], category_id: created.categories[3] });
  await product('m-demo', { brand_id: created.brands[4], category_id: created.categories[3] });

  const banner = async (suffix, extra = {}) => created.banners.push(await insert('home_banners', { title: `${TAG} ${suffix}`, is_demo: 0, ...extra }));
  await banner('b2', { position: 2, cta_label: 'Ver', cta_url: '/produtos' });
  await banner('b1', { position: 1, image_url: 'https://res.cloudinary.com/demo/b.jpg', image_public_id: `${TAG}/b`, image_alt: 'Banner' });
  await banner('inativo', { active: 0 });
  await banner('vencido', { ends_at: past });
  await banner('futuro', { starts_at: future });
  await banner('demo', { position: 3, is_demo: 1 });
});

after(async () => {
  // Limpa SOMENTE o que ESTE teste criou: por id E pelo prefixo único. Filhos antes dos pais.
  try {
    if (created.banners.length) await db.query('DELETE FROM home_banners WHERE id = ANY(?) AND title LIKE ?', [created.banners, `${escapeLike(TAG)}%`]);
    const ids = created.products;
    if (ids.length > 0) {
      await db.query('DELETE FROM product_variants WHERE product_id = ANY(?)', [ids]);
      await db.query('DELETE FROM product_images WHERE product_id = ANY(?)', [ids]);
      await db.query('DELETE FROM products WHERE id = ANY(?) AND slug LIKE ?', [ids, `${escapeLike(TAG)}%`]);
    }
    if (created.categories.length) await db.query('DELETE FROM categories WHERE id = ANY(?) AND slug LIKE ?', [created.categories, `${escapeLike(TAG)}%`]);
    if (created.brands.length) await db.query('DELETE FROM brands WHERE id = ANY(?) AND slug LIKE ?', [created.brands, `${escapeLike(TAG)}%`]);
  } finally {
    await db.end();
  }
});

test('listagem mostra só produtos visíveis (sem rascunho, excluído ou categoria inativa)', async () => {
  const res = await list('&ordem=nome');
  assert.equal(res.status, 200);
  assert.deepEqual(names(res), ['a', 'b', 'c', 'h']);
  assert.equal(res.body.total, 4);
});

test('card: preço vigente, imagem/substituta, disponibilidade sem expor quantidades', async () => {
  const res = await list('&ordem=nome');
  const [a, b, c, h] = res.body.items;
  assert.deepEqual(a.image, { url: 'https://res.cloudinary.com/demo/a.jpg', alt: 'Tênis A de lado', isPlaceholder: false });
  assert.equal(a.available, true);
  assert.deepEqual(a.availableSizes, [40]);
  assert.equal(b.salePriceCents, 15000);
  assert.equal(b.available, false); // estoque 1, reservado 1
  assert.equal(c.salePriceCents, null); // promoção vencida
  assert.deepEqual(c.availableSizes, [40.5]);
  assert.equal(h.salePriceCents, null); // promoção ainda não começou
  assert.equal(h.image.isPlaceholder, true);
  assert.ok(h.image.alt.length > 0);
  assert.ok(!JSON.stringify(res.body).match(/stock|reserved|_qty/), 'não expõe quantidades');
});

test('ordenação por preço usa o preço vigente', async () => {
  assert.deepEqual(names(await list('&ordem=menor-preco')), ['a', 'h', 'b', 'c']); // 100, 120, 150 (promo), 300
  assert.deepEqual(names(await list('&ordem=maior-preco')), ['c', 'b', 'h', 'a']);
});

test('filtros: tamanho disponível, preço vigente, marca, busca e destaque', async () => {
  assert.deepEqual(names(await list('&tamanho=40,5')), ['c']);
  assert.deepEqual(names(await list('&tamanho=41')), []); // existe, mas sem estoque
  assert.deepEqual(names(await list('&tamanho=42')), []); // estoque todo reservado
  assert.deepEqual(names(await list('&precoMin=140&precoMax=160')), ['b']); // 150 na promoção
  assert.equal((await list(`&marca=${TAG}-marca`)).body.total, 4);
  assert.equal((await list('&marca=marca-inexistente')).body.total, 0);
  assert.deepEqual(names(await list(`&q=${encodeURIComponent(`${TAG} c`)}`)), ['c']);
  assert.equal((await list('&q=%25%25')).body.total, 0); // "%%" não vira curinga
  assert.equal((await request(app).get(`/api/catalog/products?q=${encodeURIComponent(`${TAG} vazia`)}`)).body.total, 0); // família sem produto
  assert.equal((await request(app).get(`/api/catalog/products?marca=${TAG}-marca2&q=${encodeURIComponent(`${TAG} familia2`)}`)).body.total, 1); // busca pela família, sem acento e em minúsculas
  assert.equal((await request(app).get(`/api/catalog/products?marca=${TAG}-marca2&q=${encodeURIComponent(`${TAG} FAMÍLIA2`)}`)).body.total, 1);
  assert.equal((await list('&destaque=1')).body.total, 0);
});

test('paginação', async () => {
  const res = await list('&ordem=nome&limit=3&page=2');
  assert.deepEqual(names(res), ['h']);
  assert.deepEqual([res.body.page, res.body.limit, res.body.total, res.body.totalPages], [2, 3, 4, 2]);
});

test('parâmetros inválidos devolvem 400', async () => {
  assert.equal((await list('&limit=100')).status, 400);
  assert.equal((await list('&tamanho=40,3')).status, 400);
  assert.equal((await request(app).get('/api/catalog/products/Slug_Invalido')).status, 400);
});

test('detalhe: todos os tamanhos com disponibilidade e imagens', async () => {
  const res = await request(app).get(`/api/catalog/products/${TAG}-a`);
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.variants.map(({ size, available }) => ({ size, available })), [{ size: 40, available: true }, { size: 41, available: false }]);
  assert.ok(res.body.variants.every((v) => Number.isInteger(v.id)), 'cada tamanho traz o id da variante (carrinho)');
  assert.equal(res.body.images.length, 1);
  assert.equal(res.body.available, true);
  const semFoto = await request(app).get(`/api/catalog/products/${TAG}-c`);
  assert.equal(semFoto.body.images[0].isPlaceholder, true);
});

test('detalhe: 404 para rascunho, excluído, categoria inativa e inexistente', async () => {
  for (const s of ['rascunho', 'excluido', 'cat-off', 'nao-existe']) {
    const res = await request(app).get(`/api/catalog/products/${TAG}-${s}`);
    assert.equal(res.status, 404, s);
    assert.equal(res.body.code, 'not_found');
  }
});

test('categorias: só ativas e com produto visível', async () => {
  const res = await request(app).get('/api/catalog/categories');
  assert.equal(res.status, 200);
  const slugs = res.body.items.map((c) => c.slug);
  assert.ok(slugs.includes(CAT));
  assert.ok(!slugs.includes(`${TAG}-off`));
  assert.ok(!slugs.includes(`${TAG}-vazia`));
});

test('marcas: só ativas, com produto visível e nunca [DEMO]', async () => {
  const res = await request(app).get('/api/catalog/brands');
  assert.equal(res.status, 200);
  const slugs = res.body.items.map((b) => b.slug);
  assert.ok(slugs.includes(`${TAG}-marca`) && slugs.includes(`${TAG}-marca2`));
  assert.ok(!slugs.includes(`${TAG}-marca-off`), 'marca inativa');
  assert.ok(!slugs.includes(`${TAG}-marca-vazia`), 'marca sem produto');
  assert.ok(!slugs.includes(`${TAG}-marca-demo`), 'marca demo (a API de teste roda fora de produção)');
  assert.ok(!(await listBrands()).some((b) => b.slug === `${TAG}-marca-demo`));
});

test('categorias por marca: só famílias com produto daquela marca', async () => {
  const res = await request(app).get(`/api/catalog/categories?marca=${TAG}-marca2`);
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.items.map((c) => c.slug), [`${TAG}-familia2`]);
  assert.equal((await request(app).get('/api/catalog/categories?marca=Marca_Invalida')).status, 400);
});

test('produção: produtos [DEMO] (is_demo = 1) ficam ocultos', async () => {
  const filters = { page: 1, limit: 24, category: CAT, order: 'nome' };
  const dev = await listProducts(filters, { includeDemo: true });
  const prod = await listProducts(filters, { includeDemo: false });
  assert.ok(dev.items.some((i) => i.slug === `${TAG}-h`));
  assert.ok(!prod.items.some((i) => i.slug === `${TAG}-h`));
  assert.equal(prod.total, 3);
});

test('banners: só ativos e dentro das datas, por posição; [DEMO] oculto em produção', async () => {
  const mine = (items) => items.filter((b) => b.title.startsWith(TAG)).map((b) => b.title.replace(`${TAG} `, ''));
  const res = await request(app).get('/api/catalog/banners');
  assert.equal(res.status, 200);
  assert.deepEqual(mine(res.body.items), ['b1', 'b2', 'demo']);
  const [b1, b2] = res.body.items.filter((b) => b.title.startsWith(TAG));
  assert.deepEqual(b1.image, { url: 'https://res.cloudinary.com/demo/b.jpg', alt: 'Banner' });
  assert.deepEqual(b2.cta, { label: 'Ver', url: '/produtos' });
  assert.deepEqual(mine(await listBanners({ includeDemo: false })), ['b1', 'b2']);
});
