'use client';
import AuditList from '../AuditList';

export default function AuditPage() {
  return (
    <>
      <h1>Auditoria</h1>
      <p className="muted">As 200 ações mais recentes no painel (logins, cadastros, preços, estoque e fotos).</p>
      <AuditList limit={200} />
    </>
  );
}
