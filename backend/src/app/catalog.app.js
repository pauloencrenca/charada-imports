// Catálogo PÚBLICO: monta as respostas da vitrine a partir do repositório.
// Estoque: a API devolve só disponível/indisponível, nunca quantidades.
import { isAvailable, imageOrFallback } from '../domain/catalog.domain.js';
import * as repo from '../domain/repository/catalog.repository.js';

const toProduct = (r) => ({
  slug: r.slug,
  name: r.name,
  brand: { name: r.brand_name, slug: r.brand_slug },
  category: { name: r.category_name, slug: r.category_slug },
  priceCents: r.price_cents,
  salePriceCents: r.sale_price_cents ?? null,
});

async function loadImagesAndVariants(ids) {
  const { images, variants } = await repo.findImagesAndVariants(ids);
  const byId = new Map(ids.map((id) => [id, { images: [], variants: [] }]));
  for (const i of images) byId.get(i.product_id).images.push(i);
  for (const v of variants) {
    // id = variantId usado pelo carrinho e pelo checkout
    byId.get(v.product_id).variants.push({ id: v.id, size: Number(v.size), available: isAvailable(v.stock_qty, v.reserved_qty) });
  }
  return byId;
}

export async function listProducts(filters, options) {
  const { rows, total } = await repo.findProducts(filters, options);
  const extra = rows.length ? await loadImagesAndVariants(rows.map((r) => r.id)) : new Map();
  const items = rows.map((r) => {
    const { images, variants } = extra.get(r.id);
    const availableSizes = variants.filter((v) => v.available).map((v) => v.size);
    return { ...toProduct(r), image: imageOrFallback(images[0], r.name), available: availableSizes.length > 0, availableSizes };
  });
  return { items, page: filters.page, limit: filters.limit, total, totalPages: Math.ceil(total / filters.limit) };
}

export async function getProductBySlug(slug, options) {
  const row = await repo.findProductBySlug(slug, options);
  if (!row) return null;
  const { images, variants } = (await loadImagesAndVariants([row.id])).get(row.id);
  return {
    ...toProduct(row),
    shortDescription: row.short_description,
    description: row.description,
    images: images.length ? images.map((i) => imageOrFallback(i, row.name)) : [imageOrFallback(null, row.name)],
    available: variants.some((v) => v.available),
    variants,
  };
}

export const listCategories = (options, brand) => repo.findCategories(options, brand);
export const listBrands = () => repo.findBrands();

export async function listBanners(options) {
  const rows = await repo.findBanners(options);
  return rows.map((r) => ({
    title: r.title,
    subtitle: r.subtitle,
    cta: r.cta_label && r.cta_url ? { label: r.cta_label, url: r.cta_url } : null,
    image: r.image_url ? { url: r.image_url, alt: r.image_alt } : null,
  }));
}
