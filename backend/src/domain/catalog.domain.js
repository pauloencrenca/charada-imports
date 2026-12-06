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

// Foto ilustrativa do modelo (frontend/public/modelos) para produto ainda sem foto própria, escolhida pelo nome.
// Drift, Utility, cores sem foto (TN branco ou dourado) e modelos sem foto livre ficam sem (null): o front mostra
// o espaço neutro em vez de uma foto que não bate com o nome.
export function modelPhoto(productName) {
  const n = String(productName ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const file =
    /vomero/.test(n) ? (/laranja|vermelh|orange|red/.test(n) ? 'vomero-laranja' : 'vomero-branco')
    : /shox/.test(n) ? 'shox'
    : /drift|utility/.test(n) ? null
    : /plus\s*(iii|3)\b|\btn\s*3\b/.test(n) ? 'tn3'
    : /air max plus|\btn\b/.test(n) ? (/branc|white|dourad|gold/.test(n) ? null : /azul|blue/.test(n) ? (/vermelh|red/.test(n) ? 'tn-colorido' : 'tn-azul') : 'tn-preto')
    : null;
  return file ? `/modelos/${file}.jpg` : null;
}

// Imagem substituta: sem foto cadastrada, a API devolve a foto ilustrativa do modelo (ou url null, e o front
// usa o espaço neutro). isPlaceholder continua true nesse caso. O texto alternativo nunca fica vazio.
export function imageOrFallback(image, productName) {
  if (image?.url) return { url: image.url, alt: image.alt_text || productName, isPlaceholder: false };
  return { url: modelPhoto(productName), alt: productName, isPlaceholder: true };
}
