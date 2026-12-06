// Regras puras do catálogo (sem banco), reutilizadas pela API, pelo admin e pelos testes.
export const MIN_SIZE = 15;
export const MAX_SIZE = 55;

// Uma variante está disponível quando estoque - reservas > 0.
export function isAvailable(stockQty, reservedQty) {
  return Number.isInteger(stockQty) && Number.isInteger(reservedQty) && stockQty - reservedQty > 0;
}

// Tamanho de calçado: inteiro ou meio número (40 ou 40,5), de 15 a 55.
export function isValidShoeSize(size) {
  return typeof size === 'number' && Number.isFinite(size) && size >= MIN_SIZE && size <= MAX_SIZE && Number.isInteger(size * 2);
}

// Imagem substituta: sem foto cadastrada, a API devolve url null e o front usa o espaço neutro.
// O texto alternativo nunca fica vazio.
export function imageOrFallback(image, productName) {
  if (image?.url) return { url: image.url, alt: image.alt_text || productName, isPlaceholder: false };
  return { url: null, alt: productName, isPlaceholder: true };
}
