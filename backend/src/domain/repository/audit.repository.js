// Acesso ao banco do log de auditoria (tabela audit_logs).
import { db } from '../../config/db.js';

// Dentro de uma transação, passe o `conn` dela: a alteração e o registro do log valem juntos ou nenhum vale.
export const insertAudit = (conn, { adminId, ip }, action, entity, entityId, details) =>
  conn.query(
    'INSERT INTO audit_logs (admin_user_id, action, entity, entity_id, details, ip) VALUES (?, ?, ?, ?, ?, ?)',
    [adminId ?? null, action, entity ?? null, entityId == null ? null : String(entityId), details ? JSON.stringify(details) : null, ip ?? null]
  );

export async function findAudit({ entity, entityId, limit }) {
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
  return rows;
}
