import { AppError } from '../utils/AppError.js';

// Valida params, query e body com schemas zod. Uso:  validate({ query: meuSchema, params: outro })
// Os dados validados (já convertidos e com padrões aplicados) ficam em req.validated.
// Nota: no Express 5 req.query é somente leitura, por isso NÃO reescrevemos req.query.
// Parâmetros de query vazios ("?q=") são tratados como ausentes.
function dropEmpty(obj) {
  return Object.fromEntries(Object.entries(obj ?? {}).filter(([, v]) => v !== ''));
}

export function validate(schemas) {
  return (req, res, next) => {
    const validated = {};
    const issues = [];
    for (const part of ['params', 'query', 'body']) {
      if (!schemas[part]) continue;
      const input = part === 'query' ? dropEmpty(req.query) : req[part];
      const result = schemas[part].safeParse(input);
      if (result.success) {
        validated[part] = result.data;
      } else {
        for (const issue of result.error.issues) {
          issues.push({ in: part, field: issue.path.join('.'), message: issue.message });
        }
      }
    }
    if (issues.length > 0) return next(AppError.badRequest('Dados inválidos', issues));
    req.validated = validated;
    next();
  };
}
