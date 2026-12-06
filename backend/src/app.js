// Monta o Express (middlewares + rotas). Fica separado do server.js para os testes
// conseguirem usar o app sem abrir uma porta de rede.
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { randomUUID } from 'node:crypto';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import healthRoutes from './controller/health.controller.js';
import catalogRoutes from './controller/catalog.controller.js';
import checkoutRoutes from './controller/checkout.controller.js';
import adminRoutes from './controller/admin.controller.js';
import contaRoutes from './controller/conta.controller.js';
import { errorHandler } from './middlewares/errorHandler.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY); // >0 quando houver proxy/hospedagem na frente (IP real do cliente)

  app.use(helmet()); // cabeçalhos de segurança
  app.use(cors({ origin: env.SITE_URL, credentials: true })); // só o site da loja pode chamar a API pelo navegador
  // Cada requisição ganha um id (útil para achar o erro nos logs) e é registrada ao terminar.
  // Registramos só o caminho (sem ?query) para não gravar dados sensíveis.
  app.use((req, res, next) => {
    req.id = randomUUID();
    res.setHeader('X-Request-Id', req.id);
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      const ms = Math.round(Number(process.hrtime.bigint() - start) / 1e6);
      logger.info({ reqId: req.id, method: req.method, path: req.path, status: res.statusCode, ms }, 'request');
    });
    next();
  });

  // Depois do request ID: assim até um JSON inválido responde e registra com o id da requisição.
  app.use(express.json({ limit: '100kb' })); // transforma o corpo JSON em objeto e limita o tamanho

  app.use('/api/health', healthRoutes); // antes do limitador: monitores podem consultar com frequência
  app.use('/api', rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false }));

  // Rotas dos módulos entram aqui nas próximas etapas.
  app.use('/api/catalog', catalogRoutes); // catálogo público (somente leitura)
  app.use('/api', checkoutRoutes); // carrinho, frete, checkout, pedido e aviso de pagamento
  app.use('/api/conta', contaRoutes); // cadastro e login de clientes (e do admin pela mesma tela)
  app.use('/api/admin', adminRoutes); // painel de gestão (exige login)

  app.use((req, res) => res.status(404).json({ error: 'Rota não encontrada' }));

  // Tratador de erros (AppError -> resposta controlada; demais -> 500 genérico)
  app.use(errorHandler);

  return app;
}
