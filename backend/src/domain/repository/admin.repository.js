// Acesso ao banco do painel (marcas, categorias, produtos, tamanhos e fotos). Só SQL: regras em app/admin.app.js.
// `conn` é a conexão da transação; as consultas soltas usam o pool `db`.
import { db } from '../../config/db.js';
import { searchSql, searchPattern, insertSql, setSql } from '../../utils/sql.js';

// Tabelas fixas do código (nunca texto do usuário).
const LOOKUP_TABLES = { brand: 'brands', category: 'categories' };

export async function findLookups() {
  const [brands] = await db.query('SELECT id, name, slug, active, is_demo FROM brands ORDER BY name');
  const [categories] = await db.query('SELECT id, name, slug, active, is_demo FROM categories ORDER BY position, name');
  return { brands, categories };
}

export async function lookupSlugExists(conn, kind, slug) {
  const [[row]] = await conn.query(`SELECT 1 FROM ${LOOKUP_TABLES[kind]} WHERE slug = ?`, [slug]);
  return Boolean(row);
}

export async function insertLookup(conn, kind, name, slug) {
  const [[r]] = await conn.query(`INSERT INTO ${LOOKUP_TABLES[kind]} (name, slug) VALUES (?, ?) RETURNING id`, [name, slug]);
  return r.id;
}

export async function findAdminProducts({ q, page, pageSize }) {
  const where = ['p.deleted_at IS NULL'];
  const params = [];
  if (q) { where.push(`(${searchSql('p.name')} OR ${searchSql('p.slug')})`); params.push(searchPattern(q), searchPattern(q)); }
  const whereSql = `WHERE ${where.join(' AND ')}`;
  const [[{ total }]] = await db.query(`SELECT COUNT(*) AS total FROM products p ${whereSql}`, params);
  const [rows] = await db.query(
    `SELECT p.id, p.name, p.slug, p.status, p.price_cents, p.promo_price_cents, p.is_featured, p.is_demo,
       b.name AS brand_name, c.name AS category_name,
       (SELECT COALESCE(SUM(v.stock_qty), 0) FROM product_variants v WHERE v.product_id = p.id) AS stock_total,
       (SELECT i.url FROM product_images i WHERE i.product_id = p.id ORDER BY i.position, i.id LIMIT 1) AS image_url
     FROM products p JOIN brands b ON b.id = p.brand_id JOIN categories c ON c.id = p.category_id
     ${whereSql} ORDER BY p.updated_at DESC, p.id DESC LIMIT ? OFFSET ?`,
    [...params, pageSize, (page - 1) * pageSize]
  );
  return { rows, total };
}

export async function findProduct(id) {
  const [[p]] = await db.query('SELECT * FROM products WHERE id = ? AND deleted_at IS NULL', [id]);
  if (!p) return null;
  const [variants] = await db.query(
    'SELECT id, size, sku, stock_qty, reserved_qty, active FROM product_variants WHERE product_id = ? ORDER BY size', [id]
  );
  const [images] = await db.query(
    'SELECT id, public_id, url, alt_text, width, height, position FROM product_images WHERE product_id = ? ORDER BY position, id', [id]
  );
  return { product: p, variants, images };
}

export async function productSlugExists(conn, slug) {
  const [[found]] = await conn.query('SELECT 1 FROM products WHERE slug = ?', [slug]); // inclui excluídos
  return Boolean(found);
}

export async function insertProduct(conn, row) {
  const [[r]] = await conn.query(...insertSql('products', row));
  return r.id;
}

// columns: nomes fixos do código (productColumns), nunca texto do usuário.
export async function lockProductColumns(conn, id, columns) {
  const [[row]] = await conn.query(`SELECT ${columns.join(', ')} FROM products WHERE id = ? AND deleted_at IS NULL FOR UPDATE`, [id]);
  return row ?? null;
}

export const updateProduct = (conn, id, row) => conn.query(`UPDATE products SET ${setSql(row)} WHERE id = ?`, [...Object.values(row), id]);

export async function lockProduct(conn, id) {
  const [[p]] = await conn.query('SELECT id FROM products WHERE id = ? AND deleted_at IS NULL FOR UPDATE', [id]);
  return p ?? null;
}

export async function insertVariant(conn, productId, { size, sku, stockQty }) {
  const [[r]] = await conn.query('INSERT INTO product_variants (product_id, size, sku, stock_qty) VALUES (?, ?, ?, ?) RETURNING id', [productId, size, sku ?? null, stockQty]);
  return r.id;
}

export async function lockVariant(conn, id) {
  const [[v]] = await conn.query('SELECT id, product_id, size, stock_qty, reserved_qty, active FROM product_variants WHERE id = ? FOR UPDATE', [id]);
  return v ?? null;
}

export const updateVariant = (conn, id, row) => conn.query(`UPDATE product_variants SET ${setSql(row)} WHERE id = ?`, [...Object.values(row), id]);

export async function insertImage(conn, row) {
  const [[r]] = await conn.query(...insertSql('product_images', row));
  return r.id;
}

export async function lockImage(conn, id) {
  const [[img]] = await conn.query('SELECT id, product_id, public_id, alt_text, position FROM product_images WHERE id = ? FOR UPDATE', [id]);
  return img ?? null;
}

export const updateImage = (conn, id, row) => conn.query(`UPDATE product_images SET ${setSql(row)} WHERE id = ?`, [...Object.values(row), id]);
export const deleteImage = (conn, id) => conn.query('DELETE FROM product_images WHERE id = ?', [id]);

// Importação de fotos por pasta
export async function findProductBySlug(slug) {
  const [[p]] = await db.query('SELECT id, name FROM products WHERE slug = ? AND deleted_at IS NULL', [slug]);
  return p ?? null;
}

export async function findImagePublicIds(productId) {
  const [rows] = await db.query('SELECT public_id FROM product_images WHERE product_id = ?', [productId]);
  return rows.map((r) => r.public_id);
}
