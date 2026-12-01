// Foto do produto ou o espaço neutro (produto sem foto cadastrada).
export default function ProductImage({ image, eager = false }) {
  if (image?.url) {
    return <img className="foto" src={image.url} alt={image.alt} loading={eager ? 'eager' : 'lazy'} decoding="async" />;
  }
  return (
    <div className="foto foto-vazia" role="img" aria-label={image?.alt ?? 'Produto sem foto'}>
      <svg viewBox="0 0 64 32" width="64" aria-hidden="true">
        <path d="M4 26h56v2H4zM6 24c0-6 4-14 10-14l8 6 10-2c8 0 18 4 24 10H6z" fill="currentColor" />
      </svg>
    </div>
  );
}
