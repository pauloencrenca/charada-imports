// Regras do painel administrativo. Toda alteração roda em transação junto com o registro de auditoria.
// ctx = { adminId, ip } de quem está fazendo a alteração.
import { db } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import { withTransaction } from '../../utils/transaction.js';
import { generateUniqueSlug } from '../../utils/slug.js';
import { escapeLike, isDuplicateKeyError } from '../../utils/sql.js';
import { recordAudit, diffFields } from './audit.js';
import { isOwnImage, destroyImage } from './cloudinary.js';

const ADMIN_PAGE_SIZE = 50;

// Corpo validado (camelCase) -> colunas do banco. Datas viram Date (gravadas em UTC pelo pool).
const toDate = (v) => (v ? new Date(v) : null);
const productColumns = (d) => ({
  name: d.name,
  brand_id: d.brandId,
  category_id: d.categoryId,
  short_description: d.shortDescription ?? null,
  description: d.description ?? null,
  price_cents: d.priceCents,
  promo_price_cents: d.promoPriceCents ?? null,
  promo_starts_at: toDate(d.promoStartsAt),
  promo_ends_at: toDate(d.promoEndsAt),
  status: d.status,
  is_featured: d.isFeatured ? 1 : 0,
});

// Erros do banco que o usuário consegue corrigir viram 400/409 com mensagem clara.
function friendlyDbError(err, duplicateMessage) {
  if (isDuplicateKeyError(err)) return AppError.conflict(duplicateMessage);
  if (err?.errno === 1452 || err?.code === 'ER_NO_REFERENCED_ROW_2') return AppError.badRequest('Marca ou categoria inexistente');
  return err;
}

// ---------- Marcas e categorias (necessárias para cadastrar produto) ----------
const LOOKUP_TABLES = { brand: 'brands', category: 'categories' };

export async function listLookups() {
  const [brands] = await db.query('SELECT id, name, slug, active, is_demo FROM brands ORDER BY name');
  const [categories] = await db.query('SELECT id, name, slug, active, is_demo FROM categories ORDER BY position, name');
  return { brands, categories };
}

export async function createLookup(kind, { name }, ctx) {
  const table = LOOKUP_TABLES[kind];
  try {
    return await withTransaction(db, async (conn) => {
      const slug = await generateUniqueSlug(name, async (s) => {
        const [[row]] = await conn.query(`SELECT 1 FROM ${table} WHERE slug = ?`, [s]);
        return Boolean(row);
      }, { maxLength: 100 });
      const [r] = await conn.query(`INSERT INTO ${table} (name, slug) VALUES (?, ?)`, [name, slug]);
      await recordAudit(conn, ctx, `${kind}.create`, kind, r.insertId, { name, slug });
      return { id: r.insertId, name, slug };
    });
  } catch (err) {
    throw friendlyDbError(err, `Já existe ${kind === 'brand' ? 'uma marca' : 'uma categoria'} com esse nome`);
  }
}

// ---------- Produtos ----------
export async function listAdminProducts({ q, page = 1 }) {
  const where = ['p.deleted_at IS NULL'];
  const params = [];
  if (q) { where.push('(p.name LIKE ? OR p.slug LIKE ?)'); params.push(`%${escapeLike(q)}%`, `%${escapeLike(q)}%`); }
  const whereSql = `WHERE ${where.join(' AND ')}`;
  const [[{ total }]] = await db.query(`SELECT COUNT(*) AS total FROM products p ${whereSql}`, params);
  const [rows] = await db.query(
    `SELECT p.id, p.name, p.slug, p.status, p.price_cents, p.promo_price_cents, p.is_featured, p.is_demo,
       b.name AS brand_name, c.name AS category_name,
       (SELECT COALESCE(SUM(v.stock_qty), 0) FROM product_variants v WHERE v.product_id = p.id) AS stock_total,
       (SELECT i.url FROM product_images i WHERE i.product_id = p.id ORDER BY i.position, i.id LIMIT 1) AS image_url
     FROM products p JOIN brands b ON b.id = p.brand_id JOIN categories c ON c.id = p.category_id
     ${whereSql} ORDER BY p.updated_at DESC, p.id DESC LIMIT ? OFFSET ?`,
    [...params, ADMIN_PAGE_SIZE, (page - 1) * ADMIN_PAGE_SIZE]
  );
  const items = rows.map((r) => ({
    id: r.id, name: r.name, slug: r.slug, status: r.status, priceCents: r.price_cents,
    promoPriceCents: r.promo_price_cents, isFeatured: Boolean(r.is_featured), isDemo: Boolean(r.is_demo),
    brand: r.brand_name, category: r.category_name, stockTotal: Number(r.stock_total), imageUrl: r.image_url,
  }));
  return { items, page, total, totalPages: Math.ceil(total / ADMIN_PAGE_SIZE) };
}

export async function getAdminProduct(id) {
  const [[p]] = await db.query('SELECT * FROM products WHERE id = ? AND deleted_at IS NULL', [id]);
  if (!p) throw AppError.notFound('Produto não encontrado');
  const [variants] = await db.query(
    'SELECT id, size, sku, stock_qty, reserved_qty, active FROM product_variants WHERE product_id = ? ORDER BY size', [id]
  );
  const [images] = await db.query(
    'SELECT id, public_id, url, alt_text, width, height, position FROM product_images WHERE product_id = ? ORDER BY position, id', [id]
  );
  return {
    id: p.id, name: p.name, slug: p.slug, brandId: p.brand_id, categoryId: p.category_id,
    shortDescription: p.short_description, description: p.description,
    priceCents: p.price_cents, promoPriceCents: p.promo_price_cents,
    promoStartsAt: p.promo_starts_at, promoEndsAt: p.promo_ends_at,
    status: p.status, isFeatured: Boolean(p.is_featured), isDemo: Boolean(p.is_demo),
    variants: variants.map((v) => ({
      id: v.id, size: Number(v.size), sku: v.sku, stockQty: v.stock_qty, reservedQty: v.reserved_qty, active: Boolean(v.active),
    })),
    images: images.map((i) => ({
      id: i.id, publicId: i.public_id, url: i.url, altText: i.alt_text, width: i.width, height: i.height, position: i.position,
    })),
  };
}

export async function createProduct(data, ctx) {
  const row = productColumns(data);
  try {
    const id = await withTransaction(db, async (conn) => {
      const slug = await generateUniqueSlug(data.name, async (s) => {
        const [[found]] = await conn.query('SELECT 1 FROM products WHERE slug = ?', [s]); // inclui excluídos
        return Boolean(found);
      }, { maxLength: 190 });
      const [r] = await conn.query('INSERT INTO products SET ?', [{ ...row, slug }]);
      await recordAudit(conn, ctx, 'product.create', 'product', r.insertId, { ...row, slug });
      return r.insertId;
    });
    return getAdminProduct(id);
  } catch (err) {
    // Corrida rara: outro cadastro pegou o mesmo slug entre a checagem e o INSERT. Tente salvar de novo.
    throw friendlyDbError(err, 'Outro produto acabou de usar esse endereço. Salve novamente.');
  }
}

// Edição de dados e PREÇO. O slug não muda (links já divulgados continuam funcionando).
export async function updateProduct(id, data, ctx) {
  const after = productColumns(data);
  try {
    await withTransaction(db, async (conn) => {
      const [[before]] = await conn.query(
        `SELECT ${Object.keys(after).join(', ')} FROM products WHERE id = ? AND deleted_at IS NULL FOR UPDATE`, [id]
      );
      if (!before) throw AppError.notFound('Produto não encontrado');
      const changes = diffFields(before, after);
      if (!changes) return;
      await conn.query('UPDATE products SET ? WHERE id = ?', [after, id]);
      const priceChanged = 'price_cents' in changes || 'promo_price_cents' in changes;
      await recordAudit(conn, ctx, priceChanged ? 'product.price_update' : 'product.update', 'product', id, changes);
    });
  } catch (err) {
    throw friendlyDbError(err, 'Conflito ao salvar o produto');
  }
  return getAdminProduct(id);
}

// ---------- Tamanhos e estoque ----------
export async function addVariant(productId, { size, sku, stockQty }, ctx) {
  try {
    await withTransaction(db, async (conn) => {
      const [[p]] = await conn.query('SELECT id FROM products WHERE id = ? AND deleted_at IS NULL FOR UPDATE', [productId]);
      if (!p) throw AppError.notFound('Produto não encontrado');
      const [r] = await conn.query(
        'INSERT INTO product_variants (product_id, size, sku, stock_qty) VALUES (?, ?, ?, ?)', [productId, size, sku ?? null, stockQty]
      );
      await recordAudit(conn, ctx, 'variant.create', 'product', productId, { variantId: r.insertId, size, sku: sku ?? null, stockQty });
    });
  } catch (err) {
    throw friendlyDbError(err, 'Esse tamanho ou SKU já está cadastrado');
  }
  return getAdminProduct(productId);
}

// Ajuste de estoque: define a quantidade física. Nunca abaixo do que já está reservado em pedidos.
export async function updateVariant(variantId, { stockQty, active, reason }, ctx) {
  const productId = await withTransaction(db, async (conn) => {
    const [[v]] = await conn.query(
      'SELECT id, product_id, size, stock_qty, reserved_qty, active FROM product_variants WHERE id = ? FOR UPDATE', [variantId]
    );
    if (!v) throw AppError.notFound('Tamanho não encontrado');
    if (stockQty !== undefined && stockQty < v.reserved_qty) {
      throw AppError.badRequest(`Há ${v.reserved_qty} unidade(s) reservada(s) em pedidos: o estoque não pode ficar abaixo disso`);
    }
    const after = { stock_qty: stockQty ?? v.stock_qty, active: active === undefined ? v.active : Number(active) };
    const changes = diffFields(v, after);
    if (!changes) return v.product_id;
    await conn.query('UPDATE product_variants SET ? WHERE id = ?', [after, variantId]);
    await recordAudit(conn, ctx, 'variant.stock_update', 'product', v.product_id, {
      variantId: v.id, size: Number(v.size), ...changes, ...(reason ? { motivo: reason } : {}),
    });
    return v.product_id;
  });
  return getAdminProduct(productId);
}

// ---------- Fotos ----------
export async function addImage(productId, data, ctx) {
  if (!isOwnImage(data)) throw AppError.badRequest('A imagem precisa ter sido enviada pelo painel para a conta da loja no Cloudinary');
  try {
    await withTransaction(db, async (conn) => {
      const [[p]] = await conn.query('SELECT id FROM products WHERE id = ? AND deleted_at IS NULL FOR UPDATE', [productId]);
      if (!p) throw AppError.notFound('Produto não encontrado');
      const [r] = await conn.query('INSERT INTO product_images SET ?', [{
        product_id: productId, public_id: data.publicId, url: data.url, alt_text: data.altText,
        width: data.width ?? null, height: data.height ?? null, position: data.position,
      }]);
      await recordAudit(conn, ctx, 'image.create', 'product', productId, { imageId: r.insertId, publicId: data.publicId, altText: data.altText });
    });
  } catch (err) {
    throw friendlyDbError(err, 'Essa imagem já está no produto');
  }
  return getAdminProduct(productId);
}

export async function updateImage(imageId, { altText, position }, ctx) {
  const productId = await withTransaction(db, async (conn) => {
    const [[img]] = await conn.query('SELECT id, product_id, alt_text, position FROM product_images WHERE id = ? FOR UPDATE', [imageId]);
    if (!img) throw AppError.notFound('Imagem não encontrada');
    const after = { alt_text: altText ?? img.alt_text, position: position ?? img.position };
    const changes = diffFields(img, after);
    if (changes) {
      await conn.query('UPDATE product_images SET ? WHERE id = ?', [after, imageId]);
      await recordAudit(conn, ctx, 'image.update', 'product', img.product_id, { imageId, ...changes });
    }
    return img.product_id;
  });
  return getAdminProduct(productId);
}

export async function deleteImage(imageId, ctx) {
  const img = await withTransaction(db, async (conn) => {
    const [[row]] = await conn.query('SELECT id, product_id, public_id FROM product_images WHERE id = ? FOR UPDATE', [imageId]);
    if (!row) throw AppError.notFound('Imagem não encontrada');
    await conn.query('DELETE FROM product_images WHERE id = ?', [imageId]);
    await recordAudit(conn, ctx, 'image.delete', 'product', row.product_id, { imageId, publicId: row.public_id });
    return row;
  });
  await destroyImage(img.public_id); // fora da transação: chamada externa
  return getAdminProduct(img.product_id);
}
