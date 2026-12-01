import { assertPoolIsTestDatabase } from './helpers/require-test-env.js'; // sempre o primeiro import
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { db } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { escapeLike } from '../src/utils/sql.js';
import { importPhotoFolders } from '../src/modules/admin/photoImport.js';

await assertPoolIsTestDatabase(db);

const TAG = `zz-photos-${process.pid}-${Date.now()}`;
const created = {};
let dir;
const uploads = [];
// Cloudinary falso: devolve o que o de verdade devolveria para a conta "loja".
const fakeUpload = async (buffer, fileName, publicId) => {
  uploads.push(publicId);
  return { publicId, url: `https://res.cloudinary.com/loja/image/upload/v1/${publicId}.jpg`, width: 800, height: 600 };
};

before(async () => {
  Object.assign(env, { CLOUDINARY_CLOUD_NAME: 'loja', CLOUDINARY_API_KEY: 'k', CLOUDINARY_API_SECRET: 's' });
  const ins = async (table, row) => (await db.query(`INSERT INTO ${table} SET ?`, [row]))[0].insertId;
  created.admin = await ins('admin_users', { email: `${TAG}@teste.local`, password_hash: 'x' });
  created.brand = await ins('brands', { name: TAG, slug: `${TAG}-marca` });
  created.category = await ins('categories', { name: TAG, slug: `${TAG}-cat` });
  created.product = await ins('products', {
    name: `${TAG} Tênis Preto`, slug: TAG, brand_id: created.brand, category_id: created.category, price_cents: 10000,
  });

  dir = await mkdtemp(join(tmpdir(), 'fotos-'));
  await mkdir(join(dir, TAG));
  await mkdir(join(dir, `${TAG}-nao-existe`));
  for (const name of ['10.jpg', '2.JPG', 'Lado Esquerdo.png', 'anotacoes.txt']) await writeFile(join(dir, TAG, name), 'img');
});

after(async () => {
  Object.assign(env, { CLOUDINARY_CLOUD_NAME: undefined, CLOUDINARY_API_KEY: undefined, CLOUDINARY_API_SECRET: undefined });
  try {
    await rm(dir, { recursive: true, force: true });
    await db.query('DELETE FROM product_images WHERE product_id = ?', [created.product]);
    await db.query('DELETE FROM products WHERE id = ? AND slug = ?', [created.product, TAG]);
    await db.query('DELETE FROM categories WHERE id = ? AND slug LIKE ?', [created.category, `${escapeLike(TAG)}%`]);
    await db.query('DELETE FROM brands WHERE id = ? AND slug LIKE ?', [created.brand, `${escapeLike(TAG)}%`]);
    await db.query('DELETE FROM audit_logs WHERE admin_user_id = ?', [created.admin]);
    await db.query('DELETE FROM admin_users WHERE id = ? AND email LIKE ?', [created.admin, `${escapeLike(TAG)}%`]);
  } finally {
    await db.end();
  }
});

test('envia as fotos da pasta do produto, em ordem, com o nome do produto e auditoria', async () => {
  const s = await importPhotoFolders(dir, { adminId: created.admin, ip: 'importacao-pasta' }, { upload: fakeUpload, log: () => {} });
  assert.equal(s.uploaded, 3); // o .txt é ignorado
  assert.deepEqual(s.failed, []);
  assert.deepEqual(s.unknownFolders, [`${TAG}-nao-existe`]);

  const [images] = await db.query('SELECT public_id, alt_text, position FROM product_images WHERE product_id = ? ORDER BY position', [created.product]);
  assert.deepEqual(images.map((i) => i.public_id), [`charada/produtos/${TAG}/2`, `charada/produtos/${TAG}/10`, `charada/produtos/${TAG}/lado-esquerdo`]);
  assert.ok(images.every((i) => i.alt_text === `${TAG} Tênis Preto`));
  const [[{ n }]] = await db.query(
    "SELECT COUNT(*) AS n FROM audit_logs WHERE action = 'image.create' AND entity_id = ? AND admin_user_id = ? AND ip = 'importacao-pasta'",
    [String(created.product), created.admin]
  );
  assert.equal(n, 3);
});

test('rodar de novo não repete fotos já enviadas', async () => {
  uploads.length = 0;
  const s = await importPhotoFolders(dir, { adminId: created.admin, ip: 'importacao-pasta' }, { upload: fakeUpload, log: () => {} });
  assert.equal(s.uploaded, 0);
  assert.equal(s.skipped, 3);
  assert.equal(uploads.length, 0); // nem chega a enviar ao Cloudinary
});
