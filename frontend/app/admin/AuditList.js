'use client';
import { useEffect, useState } from 'react';
import { api, errorText, formatDateTime } from './lib';

const ACTION_LABEL = {
  'admin.login': 'Entrou no painel',
  'admin.login_failed': 'Senha errada',
  'admin.locked': 'Conta bloqueada por tentativas',
  'admin.create': 'Admin criado',
  'admin.password_reset': 'Senha redefinida',
  'brand.create': 'Marca criada',
  'category.create': 'Categoria criada',
  'product.create': 'Produto cadastrado',
  'product.update': 'Produto editado',
  'product.price_update': 'Preço alterado',
  'variant.create': 'Tamanho adicionado',
  'variant.stock_update': 'Estoque ajustado',
  'image.create': 'Foto adicionada',
  'image.update': 'Foto editada',
  'image.delete': 'Foto removida',
};

// "price_cents: 29990 → 24990" para cada campo alterado; demais detalhes como texto curto.
function describe(details) {
  if (!details) return '';
  return Object.entries(details)
    .map(([k, v]) => (v && typeof v === 'object' && 'de' in v ? `${k}: ${v.de ?? '—'} → ${v.para ?? '—'}` : `${k}: ${v}`))
    .join(' · ');
}

export default function AuditList({ entity, entityId, version = 0, limit = 100 }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams({ limit: String(limit), ...(entity ? { entity } : {}), ...(entityId ? { entityId: String(entityId) } : {}) });
    api(`/audit-logs?${params}`).then((d) => setItems(d.items)).catch((err) => setError(errorText(err)));
  }, [entity, entityId, version, limit]);

  if (error) return <p className="erro">{error}</p>;
  if (!items) return <p className="muted">Carregando…</p>;
  if (!items.length) return <p className="muted">Nada registrado ainda.</p>;
  return (
    <div className="table-wrap">
      <table className="audit">
        <thead><tr><th>Quando</th><th>Quem</th><th>O quê</th>{!entityId && <th>Registro</th>}<th>Detalhes</th></tr></thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.id}>
              <td className="nowrap">{formatDateTime(i.createdAt)}</td>
              <td>{i.adminEmail ?? '—'}</td>
              <td>{ACTION_LABEL[i.action] ?? i.action}</td>
              {!entityId && <td>{i.entity === 'product' ? <a href={`/admin/produtos/${i.entityId}`}>produto {i.entityId}</a> : `${i.entity ?? ''} ${i.entityId ?? ''}`}</td>}
              <td className="small">{describe(i.details)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
