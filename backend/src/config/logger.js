// Logs estruturados (JSON). Em desenvolvimento ficam coloridos e legíveis (pino-pretty).
// 'redact' remove campos sensíveis caso alguém os inclua num log por engano.
import pino from 'pino';
import { env } from './env.js';

export const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: ['*.password', '*.password_hash', '*.token', '*.cpf', 'req.headers.authorization', 'req.headers.cookie'],
    censor: '[REDACTED]',
  },
  ...(env.APP_ENV === 'development' ? { transport: { target: 'pino-pretty' } } : {}),
});
