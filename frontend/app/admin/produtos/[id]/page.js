'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { api, errorText } from '../../lib';
import ProductForm from '../../ProductForm';
import Variants from './Variants';
import Images from './Images';
import AuditList from '../../AuditList';

export default function EditProductPage() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0); // muda a cada alteração: recarrega o histórico

  useEffect(() => { api(`/products/${id}`).then(setProduct).catch((err) => setError(errorText(err))); }, [id]);
  const update = (p) => { setProduct(p); setVersion((v) => v + 1); };

  if (!product) return <p className={error ? 'erro' : 'muted'}>{error || 'Carregando…'}</p>;
  return (
    <>
      <p><Link href="/admin">← Produtos</Link></p>
      <h1>{product.name}</h1>
      <p className="muted small">Endereço: /produto/{product.slug}{product.isDemo ? ' · DEMO' : ''}</p>
      <section><h2>Dados e preço</h2><ProductForm product={product} onSaved={update} /></section>
      <section><h2>Tamanhos e estoque</h2><Variants product={product} onChange={update} /></section>
      <section><h2>Fotos</h2><Images product={product} onChange={update} /></section>
      <section><h2>Histórico</h2><AuditList entity="product" entityId={product.id} version={version} /></section>
    </>
  );
}
