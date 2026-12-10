// Seed de DEMONSTRAÇÃO (Etapa 2.2). Executado por scripts/seed-demo.js.
// Regras:
//  - A conexão vem SOMENTE de openGuardedSeedConnection (variáveis, argumentos e SELECT current_database()).
//  - Tudo é marcado com is_demo = 1 e tem nome com prefixo [DEMO] (variantes herdam do produto demo).
//  - Idempotente: só insere o que falta; rodar de novo não duplica nem altera registros existentes.
//  - Se um nome/slug de demonstração já pertencer a um registro REAL (is_demo = 0), aborta tudo
//    (ROLLBACK) sem tocar no registro real.
//  - Nada é apagado nem atualizado: apenas SELECT e INSERT, dentro de uma única transação.
import { openGuardedSeedConnection } from '../config/guards.js';
import { slugify } from '../utils/slug.js';

export const DEMO_PREFIX = '[DEMO]';

const demo = (name) => `${DEMO_PREFIX} ${name}`;

export const DEMO_BRANDS = ['Aurora', 'Vértice', 'Maré'].map((n) => ({ name: demo(n), slug: slugify(demo(n)) }));

export const DEMO_CATEGORIES = [
  { name: demo('Casual'), position: 1 },
  { name: demo('Corrida'), position: 2 },
  { name: demo('Skate'), position: 3 },
].map((c) => ({ ...c, slug: slugify(c.name) }));

// Preços em centavos. Tamanhos: inteiro ou meio número (regra do catálogo).
export const DEMO_PRODUCTS = [
  { name: 'Tênis Aurora Street', brand: 'Aurora', category: 'Casual', price: 29990, promo: 24990, featured: 1,
    sizes: { 38: 5, 39: 8, 40: 10, 41: 6, 42: 0 } },
  { name: 'Tênis Aurora Run Leve', brand: 'Aurora', category: 'Corrida', price: 45990, promo: null, featured: 1,
    sizes: { 39: 4, 40: 7, 40.5: 3, 41: 5, 43: 2 } },
  { name: 'Tênis Vértice Pro Skate', brand: 'Vértice', category: 'Skate', price: 37990, promo: 33990, featured: 0,
    sizes: { 37: 3, 38: 6, 39: 6, 40: 4 } },
  { name: 'Tênis Vértice Urbano', brand: 'Vértice', category: 'Casual', price: 25990, promo: null, featured: 0,
    sizes: { 40: 2, 41: 0, 42: 5, 44: 1 } },
  { name: 'Tênis Maré Maratona', brand: 'Maré', category: 'Corrida', price: 59990, promo: 52990, featured: 1,
    sizes: { 38: 2, 39: 3, 41: 4, 42: 4, 43: 1 } },
].map((p) => {
  const name = demo(p.name);
  const slug = slugify(name);
  return {
    ...p, name, slug,
    brand: demo(p.brand), category: demo(p.category),
    shortDescription: 'Produto de demonstração: não está à venda.',
    variants: Object.entries(p.sizes).map(([size, stock]) => ({
      size: Number(size), stock, sku: `${slug.toUpperCase()}-${size}`, // ex.: DEMO-TENIS-AURORA-STREET-40.5
    })),
  };
});

// Sem imagem: o front usa o espaço neutro (evita public_id falso no Cloudinary).
export const DEMO_BANNERS = [
  { title: demo('Coleção de demonstração'), subtitle: 'Banner de exemplo para testar a página inicial.', cta: 'Ver produtos', url: '/produtos', position: 1 },
  { title: demo('Ofertas de exemplo'), subtitle: 'Preços fictícios, apenas para demonstração.', cta: 'Ver ofertas', url: '/produtos?ordem=preco', position: 2 },
];

// Devolve o id do registro existente (se for demo) ou insere e devolve o novo id.
async function ensureDemoRow(conn, { label, find, insert }) {
  const [rows] = await conn.query(find.sql, find.params);
  if (rows.length > 0) {
    const real = rows.find((r) => Number(r.is_demo) !== 1);
    if (real) throw new Error(`Seed abortado: ${label} já existe como dado REAL (is_demo = 0). Nada foi gravado.`);
    return { id: rows[0].id, created: false };
  }
  const [[row]] = await conn.query(`${insert.sql} RETURNING id`, insert.params);
  return { id: row.id, created: true };
}

const SEED_LOCK = 'charada_demo_seed';

// Insere os dados de demonstração usando uma conexão JÁ verificada. Tudo ou nada (transação).
// O lock impede dois seeds simultâneos (home_banners não tem UNIQUE e poderia duplicar).
export async function seedDemo(conn) {
  const [[lock]] = await conn.query('SELECT pg_try_advisory_lock(hashtext(?)) AS got', [SEED_LOCK]);
  if (lock?.got !== true) throw new Error('Outro seed de demonstração está em andamento. Nada foi gravado.');
  try {
    return await insertDemoData(conn);
  } finally {
    await conn.query('SELECT pg_advisory_unlock(hashtext(?))', [SEED_LOCK]).catch(() => {});
  }
}

async function insertDemoData(conn) {
  const created = { brands: 0, categories: 0, products: 0, variants: 0, banners: 0 };
  await conn.beginTransaction();
  try {
    const brandIds = new Map();
    for (const b of DEMO_BRANDS) {
      const r = await ensureDemoRow(conn, {
        label: `a marca "${b.name}"`,
        find: { sql: 'SELECT id, is_demo FROM brands WHERE slug = ? OR name = ?', params: [b.slug, b.name] },
        insert: { sql: 'INSERT INTO brands (name, slug, is_demo) VALUES (?, ?, 1)', params: [b.name, b.slug] },
      });
      brandIds.set(b.name, r.id);
      created.brands += r.created;
    }

    const categoryIds = new Map();
    for (const c of DEMO_CATEGORIES) {
      const r = await ensureDemoRow(conn, {
        label: `a categoria "${c.name}"`,
        find: { sql: 'SELECT id, is_demo FROM categories WHERE slug = ? OR name = ?', params: [c.slug, c.name] },
        insert: { sql: 'INSERT INTO categories (name, slug, position, is_demo) VALUES (?, ?, ?, 1)', params: [c.name, c.slug, c.position] },
      });
      categoryIds.set(c.name, r.id);
      created.categories += r.created;
    }

    for (const p of DEMO_PRODUCTS) {
      const r = await ensureDemoRow(conn, {
        label: `o produto com slug "${p.slug}"`,
        find: { sql: 'SELECT id, is_demo FROM products WHERE slug = ?', params: [p.slug] },
        insert: {
          sql: `INSERT INTO products (name, slug, brand_id, category_id, short_description, price_cents, promo_price_cents, status, is_featured, is_demo)
                VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, 1)`,
          params: [p.name, p.slug, brandIds.get(p.brand), categoryIds.get(p.category), p.shortDescription, p.price, p.promo, p.featured],
        },
      });
      created.products += r.created;

      // Variantes pertencem a um produto demo; só os tamanhos que faltam são inseridos.
      // SKU repetido em produto real -> erro de UNIQUE -> ROLLBACK de tudo.
      const [existing] = await conn.query('SELECT size FROM product_variants WHERE product_id = ?', [r.id]);
      const have = new Set(existing.map((v) => Number(v.size)));
      for (const v of p.variants.filter((v) => !have.has(v.size))) {
        await conn.query('INSERT INTO product_variants (product_id, size, sku, stock_qty) VALUES (?, ?, ?, ?)', [r.id, v.size, v.sku, v.stock]);
        created.variants++;
      }
    }

    for (const b of DEMO_BANNERS) {
      const r = await ensureDemoRow(conn, {
        label: `o banner "${b.title}"`,
        find: { sql: 'SELECT id, is_demo FROM home_banners WHERE title = ?', params: [b.title] },
        insert: {
          sql: 'INSERT INTO home_banners (title, subtitle, cta_label, cta_url, position, is_demo) VALUES (?, ?, ?, ?, ?, 1)',
          params: [b.title, b.subtitle, b.cta, b.url, b.position],
        },
      });
      created.banners += r.created;
    }

    await conn.commit();
    return created;
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  }
}

// Ponto de entrada: abre a conexão SÓ pela trava, executa e sempre fecha a conexão.
export async function runDemoSeed({ env, argv, connect }) {
  const conn = await openGuardedSeedConnection({ env, argv, connect });
  try {
    return await seedDemo(conn);
  } finally {
    await conn.end().catch(() => {});
  }
}
