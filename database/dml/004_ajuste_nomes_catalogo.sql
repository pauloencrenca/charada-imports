-- DML (manutenção): remove a categoria genérica "Tênis" e acerta nome/descrição dos produtos para bater com a
-- foto ilustrativa que cada um mostra (frontend/public/modelos, escolhida pelo nome em catalog.domain.js).
-- Busca por slug (igual em todo ambiente). O slug não muda: links já divulgados e as pastas de fotos continuam valendo.
-- Pode rodar de novo sem efeito colateral.
--   Rode no SQL Editor do Supabase (cole o arquivo) ou: psql "$DATABASE_URL" -f database/dml/004_ajuste_nomes_catalogo.sql
START TRANSACTION;

-- TN clássico sai de "Tênis" e vai para a família dele; a foto é toda preta.
UPDATE products p
   SET category_id = c.id,
       name = 'Nike Air Max Plus (TN) Black',
       short_description = 'O TN clássico todo preto, com as linhas onduladas no cabedal e amortecimento Air Max.'
  FROM categories c
 WHERE c.slug = 'air-max-plus-tn' AND p.slug = 'nike-air-max-plus-tn';

UPDATE products SET name = 'Nike Air Max Plus 3 (TN3) Preto/Vermelho',
       short_description = 'TN3 preto com linhas em vermelho e laranja, cabedal sem costuras.'
 WHERE slug = 'nike-air-max-plus-3-tn3';

UPDATE products SET name = 'Nike Air Max Plus (TN) Azul/Preto',
       short_description = 'TN com degradê azul e as linhas do cabedal em preto.'
 WHERE slug = 'nike-air-max-plus-tn-paris-azul-preto';

UPDATE products SET name = 'Nike Zoom Vomero Premium Branco',
       short_description = 'Vomero Premium branco com detalhes em cinza, para corrida e dia a dia.'
 WHERE slug = 'nike-zoom-vomero-premium-branco-verde-limao';

UPDATE products SET name = 'Nike Zoom Vomero Premium Vermelho/Laranja',
       short_description = 'Vomero Premium vermelho com sola laranja, para corrida e dia a dia.'
 WHERE slug = 'nike-zoom-vomero-premium-laranja';

UPDATE products SET name = 'Nike Shox NZ Preto/Azul',
       short_description = 'Shox NZ preto com detalhes em azul e as colunas de amortecimento no calcanhar.'
 WHERE slug = 'nike-shox-tl-branco';

-- Só apaga se não sobrou produto nela (FK com RESTRICT protege do mesmo jeito).
DELETE FROM categories
 WHERE slug = 'tenis' AND NOT EXISTS (SELECT 1 FROM products p WHERE p.category_id = categories.id);

COMMIT;
