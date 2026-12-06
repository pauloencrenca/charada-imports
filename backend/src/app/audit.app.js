// Log de auditoria: quem fez o quê, em qual registro, de qual IP.
import * as repo from '../domain/repository/audit.repository.js';

export async function recordAudit(conn, ctx, action, entity, entityId, details = null) {
  await repo.insertAudit(conn, ctx, action, entity, entityId, details);
}

// Só os campos que mudaram: { campo: { de, para } }. null = nada mudou.
export function diffFields(before, after) {
  const changes = {};
  for (const key of Object.keys(after)) {
    const from = before[key] ?? null;
    const to = after[key] ?? null;
    if (String(from) !== String(to)) changes[key] = { de: from, para: to };
  }
  return Object.keys(changes).length ? changes : null;
}

export async function listAudit({ entity, entityId, limit = 100 }) {
  const rows = await repo.findAudit({ entity, entityId, limit });
  return rows.map((r) => ({
    id: r.id, action: r.action, entity: r.entity, entityId: r.entity_id, details: r.details,
    ip: r.ip, createdAt: r.created_at, adminEmail: r.admin_email,
  }));
}
