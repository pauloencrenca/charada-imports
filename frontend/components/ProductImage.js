import Sneaker from './Sneaker';

// Foto do produto ou a silhueta do tênis sobre um fundo colorido (produto sem foto cadastrada).
export default function ProductImage({ image, eager = false, tint = 0 }) {
  const cls = `foto tom-${tint % 4}`;
  if (image?.url) {
    return <img className={cls} src={image.url} alt={image.alt} loading={eager ? 'eager' : 'lazy'} decoding="async" />;
  }
  return (
    <div className={`${cls} foto-vazia`}>
      <Sneaker label={image?.alt ?? 'Produto sem foto'} />
    </div>
  );
}
