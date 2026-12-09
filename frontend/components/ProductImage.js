import Sneaker from './Sneaker';
import { imageUrl } from '../lib/imagem';

// Foto do produto ou a silhueta do tênis sobre um fundo colorido (produto sem foto cadastrada).
// width: largura pedida ao Cloudinary (cartões ~640 px; foto principal do produto maior).
export default function ProductImage({ image, eager = false, tint = 0, width = 640 }) {
  const cls = `foto tom-${tint % 4}`;
  if (image?.url) {
    return <img className={cls} src={imageUrl(image.url, width)} alt={image.alt} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : undefined} decoding="async" />;
  }
  return (
    <div className={`${cls} foto-vazia`}>
      <Sneaker label={image?.alt ?? 'Produto sem foto'} />
    </div>
  );
}
