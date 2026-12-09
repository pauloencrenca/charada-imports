// Verificação de integridade SOMENTE LEITURA (transação READ ONLY): órfãos, duplicidades, preços e estoque.
// Uso: npm run db:check  |  npm run db:check:prod. Sai com código 1 se encontrar problema.
import mysql from 'mysql2/promise';
import { env } from '../src/config/env.js';

const CHECKS = {
  'variantes sem produto': 'SELECT COUNT(*) n FROM product_variants v LEFT JOIN products p ON p.id = v.product_id WHERE p.id IS NULL',
  'imagens sem produto': 'SELECT COUNT(*) n FROM product_images i LEFT JOIN products p ON p.id = i.product_id WHERE p.id IS NULL',
  'produtos sem marca': 'SELECT COUNT(*) n FROM products p LEFT JOIN brands b ON b.id = p.brand_id WHERE b.id IS NULL',
  'produtos sem categoria': 'SELECT COUNT(*) n FROM products p LEFT JOIN categories c ON c.id = p.category_id WHERE c.id IS NULL',
  'preço menor ou igual a zero': 'SELECT COUNT(*) n FROM products WHERE price_cents <= 0',
  'promoção maior ou igual ao preço': 'SELECT COUNT(*) n FROM products WHERE promo_price_cents IS NOT NULL AND promo_price_cents >= price_cents',
  'estoque ou reserva inválidos': 'SELECT COUNT(*) n FROM product_variants WHERE stock_qty < 0 OR reserved_qty < 0 OR reserved_qty > stock_qty',
  'tamanho repetido no produto': 'SELECT COUNT(*) n FROM (SELECT 1 FROM product_variants GROUP BY product_id, size HAVING COUNT(*) > 1) x',
  'produto ativo sem tamanho': "SELECT COUNT(*) n FROM products p WHERE p.status = 'active' AND p.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id)",
  'itens de pedido sem pedido': 'SELECT COUNT(*) n FROM order_items it LEFT JOIN orders o ON o.id = it.order_id WHERE o.id IS NULL',
};
const COUNTS = ['brands', 'categories', 'products', 'product_variants', 'product_images', 'home_banners', 'orders', 'customers', 'admin_users'];

const conn = await mysql.createConnection({ host: env.DB_HOST, port: env.DB_PORT, user: env.DB_USER, password: env.DB_PASSWORD, database: env.DB_NAME });
let problems = 0;
try {
  await conn.query('START TRANSACTION READ ONLY');
  const [[{ name }]] = await conn.query('SELECT DATABASE() AS name');
  console.log(`Banco conectado: ${name} em ${env.DB_HOST}`);
  const counts = {};
  for (const t of COUNTS) [[{ n: counts[t] }]] = await conn.query(`SELECT COUNT(*) n FROM ${t}`);
  [[{ n: counts['produtos excluídos (lógico)'] }]] = await conn.query('SELECT COUNT(*) n FROM products WHERE deleted_at IS NOT NULL');
  [[{ n: counts['registros de demonstração'] }]] = await conn.query('SELECT (SELECT COUNT(*) FROM products WHERE is_demo = 1) + (SELECT COUNT(*) FROM brands WHERE is_demo = 1) + (SELECT COUNT(*) FROM categories WHERE is_demo = 1) n');
  console.table(counts);
  for (const [label, sql] of Object.entries(CHECKS)) {
    const [[{ n }]] = await conn.query(sql);
    if (Number(n) > 0) { problems++; console.log(`PROBLEMA: ${label}: ${n}`); }
  }
  console.log(problems ? `${problems} tipo(s) de problema encontrado(s).` : 'Nenhum problema de integridade encontrado.');
} catch (err) {
  problems++;
  console.error('Verificação falhou:', err.message);
} finally {
  await conn.query('ROLLBACK').catch(() => {});
  await conn.end().catch(() => {});
}
process.exit(problems ? 1 : 0);
