import { AppError } from '../utils/AppError.js';
import { logger } from '../config/logger.js';

// Último middleware do Express: converte qualquer erro em resposta JSON.
// AppError -> status e mensagem definidos por nós. Outros -> 500 genérico (detalhes só no log).
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err instanceof AppError) {
    if (err.status >= 500) logger.error({ reqId: req.id, err: { message: err.message, stack: err.stack } }, 'erro');
    return res.status(err.status).json({
      error: err.message,
      code: err.code,
      ...(err.details ? { details: err.details } : {}),
    });
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido', requestId: req.id });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Conteúdo grande demais', requestId: req.id });
  // Demais falhas ao ler o corpo (charset/encoding não suportado etc.) são erro do cliente, não do servidor.
  if (err.type && Number.isInteger(err.status) && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: 'Requisição inválida', requestId: req.id });
  }

  logger.error({ reqId: req.id, err: { message: err.message, stack: err.stack } }, 'erro não tratado');
  res.status(500).json({ error: 'Erro interno', requestId: req.id });
}
