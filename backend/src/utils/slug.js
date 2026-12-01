// Slug = parte legível da URL (ex.: "Tênis Air Máx 90" -> "tenis-air-max-90").
export function slugify(text, maxLength = 120) {
  return String(text ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // remove acentos
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')                       // tudo que não é letra/número vira "-"
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/, '');
}

// Gera um slug que ainda não existe. `exists(slug)` DEVE considerar também registros
// excluídos logicamente (a UNIQUE do banco também os considera).
// Em corrida entre duas criações simultâneas, a UNIQUE do banco é a trava final:
// o service captura o erro de duplicidade (isDuplicateKeyError) e chama de novo.
export async function generateUniqueSlug(text, exists, { maxLength = 120, maxAttempts = 50 } = {}) {
  const base = slugify(text, maxLength - 6) || 'item'; // deixa espaço para o sufixo "-NN"
  if (!(await exists(base))) return base;
  for (let n = 2; n <= maxAttempts; n++) {
    const candidate = `${base}-${n}`;
    if (!(await exists(candidate))) return candidate;
  }
  throw new Error('Não foi possível gerar um slug único');
}
