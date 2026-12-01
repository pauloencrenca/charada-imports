'use client';
import ProductForm from '../../ProductForm';

export default function NewProductPage() {
  return (
    <>
      <h1>Novo produto</h1>
      <p className="muted">Depois de cadastrar você adiciona tamanhos, estoque e fotos.</p>
      <ProductForm onSaved={(p) => { window.location.href = `/admin/produtos/${p.id}`; }} />
    </>
  );
}
