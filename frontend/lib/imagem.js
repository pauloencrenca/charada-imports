// Fotos do Cloudinary no tamanho certo e no melhor formato que o navegador aceita (AVIF/WebP, senão JPEG),
// com compressão automática de boa qualidade (q_auto). c_limit nunca aumenta a foto original.
// URL de outro lugar (ou já transformada) volta como veio.
export function imageUrl(url, width) {
  const m = typeof url === 'string' && url.match(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(v\d+\/.*)$/);
  return m ? `${m[1]}f_auto,q_auto,c_limit,w_${width}/${m[2]}` : url;
}
