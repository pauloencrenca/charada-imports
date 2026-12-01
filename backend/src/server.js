// Ponto de entrada. Trata erros de inicialização com mensagens claras e encerra com segurança.
import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { db } from './config/db.js';
import { createLifecycle } from './lifecycle.js';
import { expireOrders } from './modules/checkout/checkout.service.js';

async function start() {
  // 1) Falhar rápido e com mensagem clara se o MySQL não responde
  try {
    await db.query('SELECT 1');
  } catch (err) {
    console.error(
      `Não foi possível conectar ao MySQL em ${env.DB_HOST}:${env.DB_PORT} (${err.code ?? err.message}). ` +
        'Verifique se o MySQL está ativo e se usuário/senha do arquivo .env estão corretos.'
    );
    await db.end().catch(() => {});
    process.exit(1);
  }

  // 2) Abrir a porta
  const server = createApp().listen(env.PORT);
  const lifecycle = createLifecycle({ server, db, logger });

  // Libera a cada minuto o estoque reservado de pedidos cujo prazo de pagamento acabou.
  const expiry = setInterval(() => {
    expireOrders().catch((err) => logger.error({ err: { message: err.message } }, 'falha ao expirar pedidos'));
  }, 60_000);
  expiry.unref();
  server.once('close', () => clearInterval(expiry));

  server.once('listening', () => {
    logger.info({ port: server.address().port, env: env.APP_ENV }, 'API iniciada');
  });
  server.once('error', (err) => {
    console.error(
      err.code === 'EADDRINUSE'
        ? `A porta ${env.PORT} já está em uso. Feche o outro processo ou mude PORT no .env.`
        : `Erro ao iniciar o servidor: ${err.message}`
    );
    lifecycle.shutdown('startup-error', 1);
  });

  // 3) Sinais de encerramento (a hospedagem envia SIGTERM ao atualizar; Ctrl+C envia SIGINT)
  process.on('SIGTERM', () => lifecycle.shutdown('SIGTERM'));
  process.on('SIGINT', () => lifecycle.shutdown('SIGINT'));

  // 4) Erros inesperados: registra, encerra com ordem e sai com erro (o orquestrador reinicia o processo)
  process.on('uncaughtException', (err) => {
    console.error('Erro não capturado:', err);
    lifecycle.shutdown('uncaughtException', 1);
  });
  process.on('unhandledRejection', (err) => {
    console.error('Promessa rejeitada sem tratamento:', err);
    lifecycle.shutdown('unhandledRejection', 1);
  });
}

start();
