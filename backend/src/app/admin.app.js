// Regras do painel administrativo. Toda alteração roda em transação junto com o registro de auditoria.
// ctx = { adminId, ip } de quem está fazendo a alteração.
import { db } from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import { withTransaction } from '../utils/transaction.js';
import { generateUniqueSlug } from '../utils/slug.js';
import { isDuplicateKeyError } from '../utils/sql.js';
import * as repo from '../domain/repository/admin.repository.js';
import { recordAudit, diffFields } from './audit.app.js';
import { isOwnImage, destroyImage } from '../domain/externalProxy/cloudinary.proxy.js';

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
export const listLookups = () => repo.findLookups();

export async function createLookup(kind, { name }, ctx) {
  try {
    return await withTransaction(db, async (conn) => {
      const slug = await generateUniqueSlug(name, (s) => repo.lookupSlugExists(conn, kind, s), { maxLength: 100 });
      const id = await repo.insertLookup(conn, kind, name, slug);
      await recordAudit(conn, ctx, `${kind}.create`, kind, id, { name, slug });
      return { id, name, slug };
    });
  } catch (err) {
    throw friendlyDbError(err, `Já existe ${kind === 'brand' ? 'uma marca' : 'uma categoria'} com esse nome`);
  }
}

// ---------- Produtos ----------
export async function listAdminProducts({ q, page = 1 }) {
  const { rows, total } = await repo.findAdminProducts({ q, page, pageSize: ADMIN_PAGE_SIZE });
  const items = rows.map((r) => ({
    id: r.id, name: r.name, slug: r.slug, status: r.status, priceCents: r.price_cents,
    promoPriceCents: r.promo_price_cents, isFeatured: Boolean(r.is_featured), isDemo: Boolean(r.is_demo),
    brand: r.brand_name, category: r.category_name, stockTotal: Number(r.stock_total), imageUrl: r.image_url,
  }));
  return { items, page, total, totalPages: Math.ceil(total / ADMIN_PAGE_SIZE) };
}

export async function getAdminProduct(id) {
  const found = await repo.findProduct(id);
  if (!found) throw AppError.notFound('Produto não encontrado');
  const { product: p, variants, images } = found;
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
      const slug = await generateUniqueSlug(data.name, (s) => repo.productSlugExists(conn, s), { maxLength: 190 });
      const newId = await repo.insertProduct(conn, { ...row, slug });
      await recordAudit(conn, ctx, 'product.create', 'product', newId, { ...row, slug });
      return newId;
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
      const before = await repo.lockProductColumns(conn, id, Object.keys(after));
      if (!before) throw AppError.notFound('Produto não encontrado');
      const changes = diffFields(before, after);
      if (!changes) return;
      await repo.updateProduct(conn, id, after);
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
      if (!(await repo.lockProduct(conn, productId))) throw AppError.notFound('Produto não encontrado');
      const variantId = await repo.insertVariant(conn, productId, { size, sku, stockQty });
      await recordAudit(conn, ctx, 'variant.create', 'product', productId, { variantId, size, sku: sku ?? null, stockQty });
    });
  } catch (err) {
    throw friendlyDbError(err, 'Esse tamanho ou SKU já está cadastrado');
  }
  return getAdminProduct(productId);
}

// Ajuste de estoque: define a quantidade física. Nunca abaixo do que já está reservado em pedidos.
export async function updateVariant(variantId, { stockQty, active, reason }, ctx) {
  const productId = await withTransaction(db, async (conn) => {
    const v = await repo.lockVariant(conn, variantId);
    if (!v) throw AppError.notFound('Tamanho não encontrado');
    if (stockQty !== undefined && stockQty < v.reserved_qty) {
      throw AppError.badRequest(`Há ${v.reserved_qty} unidade(s) reservada(s) em pedidos: o estoque não pode ficar abaixo disso`);
    }
    const after = { stock_qty: stockQty ?? v.stock_qty, active: active === undefined ? v.active : Number(active) };
    const changes = diffFields(v, after);
    if (!changes) return v.product_id;
    await repo.updateVariant(conn, variantId, after);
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
      if (!(await repo.lockProduct(conn, productId))) throw AppError.notFound('Produto não encontrado');
      const imageId = await repo.insertImage(conn, {
        product_id: productId, public_id: data.publicId, url: data.url, alt_text: data.altText,
        width: data.width ?? null, height: data.height ?? null, position: data.position,
      });
      await recordAudit(conn, ctx, 'image.create', 'product', productId, { imageId, publicId: data.publicId, altText: data.altText });
    });
  } catch (err) {
    throw friendlyDbError(err, 'Essa imagem já está no produto');
  }
  return getAdminProduct(productId);
}

export async function updateImage(imageId, { altText, position }, ctx) {
  const productId = await withTransaction(db, async (conn) => {
    const img = await repo.lockImage(conn, imageId);
    if (!img) throw AppError.notFound('Imagem não encontrada');
    const after = { alt_text: altText ?? img.alt_text, position: position ?? img.position };
    const changes = diffFields({ alt_text: img.alt_text, position: img.position }, after);
    if (changes) {
      await repo.updateImage(conn, imageId, after);
      await recordAudit(conn, ctx, 'image.update', 'product', img.product_id, { imageId, ...changes });
    }
    return img.product_id;
  });
  return getAdminProduct(productId);
}

export async function deleteImage(imageId, ctx) {
  const img = await withTransaction(db, async (conn) => {
    const row = await repo.lockImage(conn, imageId);
    if (!row) throw AppError.notFound('Imagem não encontrada');
    await repo.deleteImage(conn, imageId);
    await recordAudit(conn, ctx, 'image.delete', 'product', row.product_id, { imageId, publicId: row.public_id });
    return row;
  });
  await destroyImage(img.public_id); // fora da transação: chamada externa
  return getAdminProduct(img.product_id);
}
