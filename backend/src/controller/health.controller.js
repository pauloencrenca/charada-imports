// Rotas de "saúde": usadas por você, pela hospedagem e por monitores para saber se o sistema está de pé.
import { Router } from 'express';
import { db } from '../config/db.js';
import { logger } from '../config/logger.js';
import { isMissingTableError } from '../utils/sql.js';
import { loadMigrationFiles, diffMigrations } from '../config/migrations.js';

const router = Router();

// Liveness: o processo está vivo? (não toca no banco)
router.get('/', (req, res) => res.json({ status: 'ok' }));

// Readiness: está PRONTO para atender? Só responde 200 se o banco responde E todas as migrações
// exigidas pelo código estão aplicadas (e nenhuma foi alterada depois de aplicada).
router.get('/ready', async (req, res) => {
  try {
    const required = await loadMigrationFiles();
    if (required.length === 0) throw new Error('Nenhuma migração encontrada (pasta database/ddl ausente?)');

    let applied = [];
    try {
      [applied] = await db.query('SELECT name, checksum FROM schema_migrations');
    } catch (err) {
      if (!isMissingTableError(err)) throw err; // tabela ausente = nenhuma migração aplicada ainda
    }

    const { pending, changed } = diffMigrations(required, applied);
    const migrations = {
      required: required.length,
      applied: required.length - pending.length,
      pending: pending.length,
      changed: changed.length,
    };
    if (pending.length > 0 || changed.length > 0) {
      return res.status(503).json({ status: 'unavailable', database: 'ok', migrations });
    }
    res.json({ status: 'ok', database: 'ok', migrations });
  } catch (err) {
    logger.error({ err: { message: err.message } }, 'readiness falhou');
    res.status(503).json({ status: 'unavailable', database: 'error' }); // sem detalhes para o público
  }
});

export default router;
