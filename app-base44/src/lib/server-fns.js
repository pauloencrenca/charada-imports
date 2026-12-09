import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { estimateShipping } from "@/lib/store";

const SORT = {
  recentes: "-created_date",
  "menor-preco": "price_cents",
  "maior-preco": "-price_cents",
  nome: "name",
};

export const listProducts = createServerFn({ method: "GET" })
  .validator(
    z.object({
      q: z.string().max(80).optional(),
      category: z.string().max(80).optional(),
      brand: z.string().max(80).optional(),
      offer: z.boolean().optional(),
      sort: z.enum(["recentes", "menor-preco", "maior-preco", "nome"]).optional(),
      limit: z.number().int().min(1).max(48).optional(),
    })
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const query = { status: "active" };
    if (data.category) query.category_slug = data.category;
    if (data.brand) query.brand_slug = data.brand;
    if (data.offer) query.promo_price_cents = { $gt: 0 };
    if (data.q) query.name = { $regex: data.q };

    const page = await base44.entities.Product.filter(query, {
      sort: SORT[data.sort || "recentes"],
      limit: data.limit || 24,
    });
    const total = await base44.entities.Product.count(query);
    return { items: page.items, total };
  });

export const getProduct = createServerFn({ method: "GET" })
  .validator(z.object({ slug: z.string().max(190) }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const page = await base44.entities.Product.filter(
      { slug: data.slug, status: "active" },
      { limit: 1 }
    );
    const product = page.items[0] || null;
    if (!product) return null;

    const related = await base44.entities.Product.filter(
      { category_slug: product.category_slug, status: "active", slug: { $ne: product.slug } },
      { limit: 3 }
    );
    return { product, related: related.items };
  });

export const getHome = createServerFn({ method: "GET" }).handler(async ({ context }) => {
  const base44 = context.getBase44();
  const [featured, offers, latest, categories, brands] = await Promise.all([
    base44.entities.Product.filter({ status: "active", featured: true }, { sort: "-created_date", limit: 4 }),
    base44.entities.Product.filter({ status: "active", promo_price_cents: { $gt: 0 } }, { sort: "-created_date", limit: 4 }),
    base44.entities.Product.list({ sort: "-created_date", limit: 8 }),
    base44.entities.Category.list({ sort: "position", limit: 8 }),
    base44.entities.Brand.list({ sort: "position", limit: 8 }),
  ]);
  return {
    featured: featured.items,
    offers: offers.items,
    latest: latest.items,
    categories: categories.items,
    brands: brands.items,
  };
});

export const createOrder = createServerFn({ method: "POST" })
  .validator(
    z.object({
      customer_name: z.string().min(3).max(80),
      email: z.string().email().max(120),
      phone: z.string().min(8).max(20),
      cpf: z.string().min(11).max(18),
      cep: z.string().min(8).max(9),
      address: z.string().min(3).max(160),
      address_number: z.string().min(1).max(20),
      complement: z.string().max(80).optional(),
      district: z.string().min(2).max(80),
      city: z.string().min(2).max(80),
      state: z.string().min(2).max(2),
      shipping_method: z.enum(["economico", "expresso"]),
      payment_method: z.enum(["pix", "cartao"]),
      items: z
        .array(
          z.object({
            slug: z.string().max(190),
            size: z.number(),
            qty: z.number().int().min(1).max(5),
          })
        )
        .min(1)
        .max(10),
    })
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const serviceRole = base44.asServiceRole;

    const products = await serviceRole.entities.Product.filter({
      slug: { $in: data.items.map((item) => item.slug) },
      status: "active",
    });
    const bySlug = new Map(products.map((product) => [product.slug, product]));

    const lines = data.items.map((item) => {
      const product = bySlug.get(item.slug);
      if (!product) throw new Error("Um dos produtos não está mais disponível.");
      const variant = (product.sizes || []).find((s) => Number(s.size) === Number(item.size));
      if (!variant || variant.stock < item.qty) {
        throw new Error(`Sem estoque de ${product.name} no tamanho ${item.size}.`);
      }
      return {
        slug: product.slug,
        name: product.name,
        brand_name: product.brand_name,
        image_key: product.image_key,
        size: Number(item.size),
        qty: item.qty,
        price_cents: product.promo_price_cents || product.price_cents,
      };
    });

    const subtotal = lines.reduce((sum, line) => sum + line.price_cents * line.qty, 0);
    const shipping = (estimateShipping(data.cep, subtotal) || []).find(
      (option) => option.id === data.shipping_method
    );
    if (!shipping) throw new Error("Frete indisponível para o CEP informado.");

    const order = await base44.entities.Order.create({
      ...data,
      email: data.email.trim().toLowerCase(),
      items: lines,
      shipping_label: shipping.label,
      shipping_days: shipping.days,
      subtotal_cents: subtotal,
      shipping_cents: shipping.price_cents,
      total_cents: subtotal + shipping.price_cents,
      status: "aguardando_pagamento",
      order_number: `CH-${crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`,
    });

    for (const line of lines) {
      const product = bySlug.get(line.slug);
      const sizes = (product.sizes || []).map((s) =>
        Number(s.size) === Number(line.size) ? { ...s, stock: s.stock - line.qty } : s
      );
      await serviceRole.entities.Product.update(product.id, { sizes });
    }

    return {
      order_number: order.order_number,
      total_cents: order.total_cents,
      payment_method: order.payment_method,
      shipping_label: order.shipping_label,
    };
  });

export const getOrder = createServerFn({ method: "POST" })
  .validator(z.object({ order_number: z.string().min(4).max(20), email: z.string().min(5).max(120) }))
  .handler(async ({ data, context }) => {
    const orders = await context.getBase44().asServiceRole.entities.Order.filter(
      {
        order_number: data.order_number.trim().toUpperCase(),
        email: data.email.trim().toLowerCase(),
      },
      { limit: 1 }
    );
    return orders[0] || null;
  });

export const listMyOrders = createServerFn({ method: "GET" }).handler(async ({ context }) => {
  const page = await context.getBase44().entities.Order.list({ sort: "-created_date", limit: 20 });
  return page.items;
});

export const listCategories = createServerFn({ method: "GET" }).handler(async ({ context }) => {
  const page = await context.getBase44().entities.Category.list({ sort: "position", limit: 12 });
  return page.items;
});

export const getProductsBySlugs = createServerFn({ method: "POST" })
  .validator(z.object({ slugs: z.array(z.string().max(190)).max(30) }))
  .handler(async ({ data, context }) => {
    if (!data.slugs.length) return [];
    const page = await context.getBase44().entities.Product.filter(
      { slug: { $in: data.slugs }, status: "active" },
      { limit: 30 }
    );
    return page.items;
  });