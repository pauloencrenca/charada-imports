import { MEDIA } from "@/lib/media";

export const STORE = {
  name: "Charada Imports",
  instagram: "https://www.instagram.com/charadaimportss_/",
  instagramHandle: "@charadaimportss_",
  freeShippingFrom: 49900,
  maxInstallments: 3,
  originCep: "01001-000",
};

export const brl = (cents) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format((cents || 0) / 100);

export const salePrice = (product) => product?.promo_price_cents || product?.price_cents || 0;

export const discountPercent = (product) => {
  if (!product?.promo_price_cents || product.promo_price_cents >= product.price_cents) return 0;
  return Math.round((1 - product.promo_price_cents / product.price_cents) * 100);
};

export const installmentLabel = (cents) =>
  `${STORE.maxInstallments}x de ${brl(Math.round(cents / STORE.maxInstallments))} sem juros`;

export const formatSize = (size) => String(size).replace(".", ",");

export const availableSizes = (product) =>
  (product?.sizes || []).filter((s) => (s.stock || 0) > 0);

export const inStock = (product) => availableSizes(product).length > 0;

export const totalStock = (product) =>
  (product?.sizes || []).reduce((sum, s) => sum + (s.stock || 0), 0);

// Foto real do produto (quando cadastrada) ou a foto do modelo.
export const productImage = (product) => product?.image_url || MEDIA[product?.image_key] || MEDIA.tnBlack;

export const categoryImage = (category) =>
  category?.image_url || MEDIA[category?.image_key] || MEDIA.tnBlack;

// Estimativa de frete por CEP (origem: São Paulo). O valor final é confirmado no pedido.
export function estimateShipping(cepRaw, subtotalCents) {
  const cep = String(cepRaw || "").replace(/\D/g, "");
  if (cep.length !== 8) return null;
  const region = Number(cep[0]);
  const zone = region <= 1 ? 1 : region <= 3 ? 2 : region <= 6 ? 3 : 4;
  const free = subtotalCents >= STORE.freeShippingFrom;
  return [
    {
      id: "economico",
      label: "Envio econômico",
      days: `${3 + zone} a ${7 + zone} dias úteis`,
      price_cents: free ? 0 : 1990 + zone * 500,
    },
    {
      id: "expresso",
      label: "Envio expresso",
      days: `${1 + Math.ceil(zone / 2)} a ${3 + zone} dias úteis`,
      price_cents: 3990 + zone * 700,
    },
  ];
}

export const SORT_OPTIONS = [
  { value: "recentes", label: "Mais recentes" },
  { value: "menor-preco", label: "Menor preço" },
  { value: "maior-preco", label: "Maior preço" },
  { value: "nome", label: "Nome (A-Z)" },
];