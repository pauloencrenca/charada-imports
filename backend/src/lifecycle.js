// Encerramento ordenado do servidor. Separado do server.js para poder ser testado com "dublês".
//  1) para de aceitar novas conexões e deixa as requisições em andamento terminarem;
//  2) só então libera o pool do banco;
//  3) sai com código 0 (ok) ou 1 (houve erro). Uma trava de tempo evita ficar preso para sempre.
export function createLifecycle({ server, db, logger, exit = process.exit, timeoutMs = 10_000 }) {
  let shuttingDown = false;

  async function shutdown(reason, code = 0) {
    if (shuttingDown) return; // sinais repetidos (ex.: Ctrl+C duas vezes) não encerram duas vezes
    shuttingDown = true;
    logger.info({ reason }, 'Encerrando...');

    const timer = setTimeout(() => {
      logger.error('Tempo esgotado ao encerrar; forçando saída');
      exit(1);
    }, timeoutMs);
    timer.unref();

    let exitCode = code;
    // O callback de close também é chamado com erro se o servidor nem chegou a abrir: seguimos mesmo assim.
    await new Promise((resolve) => {
      server.close(() => resolve());
      server.closeIdleConnections?.(); // fecha conexões keep-alive ociosas para não esperar à toa
    });
    try {
      await db.end();
    } catch (err) {
      logger.error({ err: { message: err.message } }, 'Erro ao liberar conexões do banco');
      exitCode = 1;
    }
    clearTimeout(timer);
    exit(exitCode);
  }

  return { shutdown };
}
