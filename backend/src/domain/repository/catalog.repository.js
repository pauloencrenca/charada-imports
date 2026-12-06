// Acesso ao banco do catálogo PÚBLICO (somente leitura). Só SQL: quem monta a resposta é app/catalog.app.js.
// Visível = produto 'active', não excluído, com marca e categoria ativas.
// includeDemo = false (produção) esconde tudo que tem is_demo = 1.
import { db } from '../../config/db.js';
import { escapeLike } from '../../utils/sql.js';

// Promoção vale só dentro das datas (NULL = sem limite). Datas gravadas em UTC.
const SALE_ACTIVE = `p.promo_price_cents IS NOT NULL
  AND (p.promo_starts_at IS NULL OR p.promo_starts_at <= UTC_TIMESTAMP())
  AND (p.promo_ends_at IS NULL OR p.promo_ends_at > UTC_TIMESTAMP())`;
export const EFFECTIVE_PRICE = `(CASE WHEN ${SALE_ACTIVE} THEN p.promo_price_cents ELSE p.price_cents END)`;

const FROM = 'FROM products p JOIN brands b ON b.id = p.brand_id JOIN categories c ON c.id = p.category_id';

const ORDER_BY = {
  recentes: 'p.created_at DESC, p.id DESC',
  'menor-preco': `${EFFECTIVE_PRICE} ASC, p.id ASC`,
  'maior-preco': `${EFFECTIVE_PRICE} DESC, p.id ASC`,
  nome: 'p.name ASC, p.id ASC',
};

const COLUMNS = `p.id, p.slug, p.name, p.price_cents,
  (CASE WHEN ${SALE_ACTIVE} THEN p.promo_price_cents END) AS sale_price_cents,
  b.name AS brand_name, b.slug AS brand_slug, c.name AS category_name, c.slug AS category_slug`;

export function visibleWhere(includeDemo) {
  const where = ["p.status = 'active'", 'p.deleted_at IS NULL', 'b.active = 1', 'c.active = 1'];
  if (!includeDemo) where.push('p.is_demo = 0', 'b.is_demo = 0', 'c.is_demo = 0');
  return where;
}

// Imagens e tamanhos de vários produtos em 2 consultas (sem uma consulta por produto).
export async function findImagesAndVariants(ids) {
  const [images] = await db.query(
    'SELECT product_id, url, alt_text FROM product_images WHERE product_id IN (?) ORDER BY product_id, position, id', [ids]
  );
  const [variants] = await db.query(
    'SELECT id, product_id, size, stock_qty, reserved_qty FROM product_variants WHERE product_id IN (?) AND active = 1 ORDER BY product_id, size', [ids]
  );
  return { images, variants };
}

export async function findProducts(filters, { includeDemo }) {
  const where = visibleWhere(includeDemo);
  const params = [];
  if (filters.category) { where.push('c.slug = ?'); params.push(filters.category); }
  if (filters.brand) { where.push('b.slug = ?'); params.push(filters.brand); }
  if (filters.size !== undefined) {
    where.push(`EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id AND v.active = 1
      AND v.stock_qty - v.reserved_qty > 0 AND v.size = ?)`);
    params.push(filters.size);
  }
  if (filters.minPriceCents !== undefined) { where.push(`${EFFECTIVE_PRICE} >= ?`); params.push(filters.minPriceCents); }
  if (filters.maxPriceCents !== undefined) { where.push(`${EFFECTIVE_PRICE} <= ?`); params.push(filters.maxPriceCents); }
  if (filters.search) {
    // nome do produto (modelo + cor), marca ou família (categoria)
    const like = `%${escapeLike(filters.search)}%`;
    where.push('(p.name LIKE ? OR b.name LIKE ? OR c.name LIKE ?)');
    params.push(like, like, like);
  }
  if (filters.featured) where.push('p.is_featured = 1');

  const whereSql = `WHERE ${where.join(' AND ')}`;
  const [[{ total }]] = await db.query(`SELECT COUNT(*) AS total ${FROM} ${whereSql}`, params);
  const [rows] = await db.query(
    `SELECT ${COLUMNS} ${FROM} ${whereSql} ORDER BY ${ORDER_BY[filters.order]} LIMIT ? OFFSET ?`,
    [...params, filters.limit, (filters.page - 1) * filters.limit]
  );
  return { rows, total };
}

export async function findProductBySlug(slug, { includeDemo }) {
  const where = [...visibleWhere(includeDemo), 'p.slug = ?'];
  const [[row]] = await db.query(
    `SELECT ${COLUMNS}, p.short_description, p.description ${FROM} WHERE ${where.join(' AND ')}`, [slug]
  );
  return row ?? null;
}

// Só categorias com ao menos um produto visível (sem páginas vazias no menu).
// Com `brand` (slug): só as famílias que têm produto visível dessa marca.
export async function findCategories({ includeDemo }, brand) {
  const where = [...visibleWhere(includeDemo), 'p.category_id = c.id'];
  const params = [];
  if (brand) { where.push('b.slug = ?'); params.push(brand); }
  const [rows] = await db.query(
    `SELECT c.name, c.slug FROM categories c
     WHERE EXISTS (SELECT 1 FROM products p JOIN brands b ON b.id = p.brand_id WHERE ${where.join(' AND ')})
     ORDER BY c.position, c.name`,
    params
  );
  return rows;
}

// Só marcas ativas e não-demo com ao menos um produto visível e não-demo, em qualquer ambiente.
export async function findBrands() {
  const where = [...visibleWhere(false), 'p.brand_id = b.id'];
  const [rows] = await db.query(
    `SELECT b.name, b.slug FROM brands b
     WHERE EXISTS (SELECT 1 FROM products p JOIN categories c ON c.id = p.category_id WHERE ${where.join(' AND ')})
     ORDER BY b.name`
  );
  return rows;
}

// Banners da home: ativos e dentro das datas (NULL = sem limite). Datas em UTC.
export async function findBanners({ includeDemo }) {
  const where = ['active = 1', '(starts_at IS NULL OR starts_at <= UTC_TIMESTAMP())', '(ends_at IS NULL OR ends_at > UTC_TIMESTAMP())'];
  if (!includeDemo) where.push('is_demo = 0');
  const [rows] = await db.query(
    `SELECT title, subtitle, cta_label, cta_url, image_url, image_alt FROM home_banners
     WHERE ${where.join(' AND ')} ORDER BY position, id LIMIT 10`
  );
  return rows;
}
