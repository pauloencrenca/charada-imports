// Log de auditoria (tabela audit_logs da migração 001): quem fez o quê, em qual registro, de qual IP.
// Dentro de uma transação, passe o `conn` dela: a alteração e o registro do log valem juntos ou nenhum vale.
import { db } from '../../config/db.js';

export async function recordAudit(conn, { adminId, ip }, action, entity, entityId, details = null) {
  await conn.query(
    'INSERT INTO audit_logs (admin_user_id, action, entity, entity_id, details, ip) VALUES (?, ?, ?, ?, ?, ?)',
    [adminId ?? null, action, entity ?? null, entityId == null ? null : String(entityId), details ? JSON.stringify(details) : null, ip ?? null]
  );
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
  const where = [];
  const params = [];
  if (entity) { where.push('l.entity = ?'); params.push(entity); }
  if (entityId) { where.push('l.entity_id = ?'); params.push(String(entityId)); }
  const [rows] = await db.query(
    `SELECT l.id, l.action, l.entity, l.entity_id, l.details, l.ip, l.created_at, a.email AS admin_email
     FROM audit_logs l LEFT JOIN admin_users a ON a.id = l.admin_user_id
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY l.id DESC LIMIT ?`,
    [...params, limit]
  );
  return rows.map((r) => ({
    id: r.id, action: r.action, entity: r.entity, entityId: r.entity_id, details: r.details,
    ip: r.ip, createdAt: r.created_at, adminEmail: r.admin_email,
  }));
}
