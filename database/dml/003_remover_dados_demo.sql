-- DML (manutenção): remove os produtos, marcas, categorias e banners de demonstração ([DEMO]).
-- Rode antes de abrir a loja de verdade. Pedidos com produtos [DEMO] impedem a remoção (FK): apague-os antes.
--   Rode no SQL Editor do Supabase (cole o arquivo) ou: psql "$DATABASE_URL" -f database/dml/003_remover_dados_demo.sql
START TRANSACTION;
DELETE FROM home_banners WHERE is_demo = 1;
DELETE FROM products WHERE is_demo = 1; -- fotos e tamanhos saem junto (ON DELETE CASCADE)
DELETE FROM brands WHERE is_demo = 1 AND NOT EXISTS (SELECT 1 FROM products p WHERE p.brand_id = brands.id);
DELETE FROM categories WHERE is_demo = 1 AND NOT EXISTS (SELECT 1 FROM products p WHERE p.category_id = categories.id);
COMMIT;
