// Erro "esperado" com status HTTP. O errorHandler transforma em resposta JSON limpa.
// Qualquer outro erro vira 500 genérico (sem vazar detalhes internos).
export class AppError extends Error {
  constructor(status, message, { code = 'error', details } = {}) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
  static badRequest(message = 'Requisição inválida', details) {
    return new AppError(400, message, { code: 'bad_request', details });
  }
  static notFound(message = 'Recurso não encontrado') {
    return new AppError(404, message, { code: 'not_found' });
  }
  static conflict(message = 'Conflito com o estado atual') {
    return new AppError(409, message, { code: 'conflict' });
  }
}
