// Importação de fotos por pasta: cada subpasta tem o nome (slug) de um produto e as fotos dele.
//   fotos/nike-air-max-plus-tn-preto-dourado/1.jpg, 2.jpg...
// Ordem das fotos = ordem alfabética dos arquivos. Texto alternativo = nome do produto.
// Rodar de novo não repete: cada arquivo vira um public_id fixo e o que já está no produto é pulado.
import { readdir, readFile } from 'node:fs/promises';
import { join, extname, basename } from 'node:path';
import { db } from '../../config/db.js';
import { env } from '../../config/env.js';
import { slugify } from '../../utils/slug.js';
import { imageWriteSchema } from '../catalog/catalog.schemas.js';
import { addImage } from './admin.service.js';
import { uploadFromServer } from './cloudinary.js';

const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const MAX_BYTES = 10 * 1024 * 1024;
const byName = (a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }); // 2.jpg antes de 10.jpg

export async function importPhotoFolders(rootDir, ctx, { upload = uploadFromServer, log = console.log } = {}) {
  const summary = { uploaded: 0, skipped: 0, failed: [], unknownFolders: [] };
  const folders = (await readdir(rootDir, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort(byName);

  for (const slug of folders) {
    const [[product]] = await db.query('SELECT id, name FROM products WHERE slug = ? AND deleted_at IS NULL', [slug]);
    if (!product) { summary.unknownFolders.push(slug); continue; }

    const [existing] = await db.query('SELECT public_id FROM product_images WHERE product_id = ?', [product.id]);
    const known = new Set(existing.map((r) => r.public_id));
    let position = existing.length;
    const files = (await readdir(join(rootDir, slug), { withFileTypes: true }))
      .filter((f) => f.isFile() && IMAGE_EXT.has(extname(f.name).toLowerCase())).map((f) => f.name).sort(byName);

    for (const file of files) {
      const publicId = `${env.CLOUDINARY_FOLDER}/${slug}/${slugify(basename(file, extname(file)), 80) || 'foto'}`;
      if (known.has(publicId)) { summary.skipped++; continue; }
      try {
        const buffer = await readFile(join(rootDir, slug, file));
        if (buffer.length > MAX_BYTES) throw new Error('arquivo maior que 10 MB');
        const up = await upload(buffer, file, publicId);
        const data = imageWriteSchema.parse({ ...up, altText: product.name.slice(0, 160), position: position++ });
        await addImage(product.id, data, ctx); // mesma regra e auditoria do painel
        known.add(publicId);
        summary.uploaded++;
        log(`✓ ${slug}/${file}`);
      } catch (err) {
        summary.failed.push(`${slug}/${file}: ${err.message}`);
        log(`✗ ${slug}/${file}: ${err.message}`);
      }
    }
  }
  return summary;
}
