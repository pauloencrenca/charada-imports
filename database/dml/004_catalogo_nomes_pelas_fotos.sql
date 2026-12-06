-- DML (manutenção, roda UMA vez): apaga a categoria "Tênis" e dá aos tênis nomes que batem com a foto mostrada.
--  * O TN que estava em "Tênis" vai para "Air Max Plus TN" e passa a se chamar "... Black" (foto toda preta).
--  * Cor e modelo no nome seguem a foto ilustrativa (frontend/public/modelos). O slug acompanha o nome.
-- Usa slug (não id), então serve em qualquer banco. Rodar de novo não muda nada.
--   mysql -u charada -p charada_dev < database/dml/004_catalogo_nomes_pelas_fotos.sql
START TRANSACTION;

UPDATE products p
  JOIN categories velha ON velha.id = p.category_id AND velha.slug = 'tenis'
  JOIN categories nova  ON nova.slug = 'air-max-plus-tn'
   SET p.category_id = nova.id;
DELETE FROM categories WHERE slug = 'tenis'; -- a FK (RESTRICT) aborta se ainda sobrar produto nela

UPDATE products SET name = 'Nike Air Max Plus (TN) Black', slug = 'nike-air-max-plus-tn-black',
       short_description = 'O TN clássico todo preto, com as linhas onduladas no cabedal e amortecimento Air Max.'
 WHERE slug = 'nike-air-max-plus-tn';

UPDATE products SET name = 'Nike Air Max Plus 3 (TN3) Preto/Vermelho', slug = 'nike-air-max-plus-3-tn3-preto-vermelho',
       short_description = 'TN3 preto com as linhas do cabedal em vermelho e laranja.'
 WHERE slug = 'nike-air-max-plus-3-tn3';

UPDATE products SET name = 'Nike Air Max Plus (TN) Azul/Preto', slug = 'nike-air-max-plus-tn-azul-preto',
       short_description = 'TN com degradê azul e linhas pretas no cabedal.'
 WHERE slug = 'nike-air-max-plus-tn-paris-azul-preto';

UPDATE products SET name = 'Nike Zoom Vomero 5 Branco/Prata', slug = 'nike-zoom-vomero-5-branco-prata',
       short_description = 'Vomero 5 branco com detalhes prata, para corrida e dia a dia.'
 WHERE slug = 'nike-zoom-vomero-premium-branco-verde-limao';

UPDATE products SET name = 'Nike Zoom Vomero 5 Vermelho/Laranja', slug = 'nike-zoom-vomero-5-vermelho-laranja',
       short_description = 'Vomero 5 vermelho com a sola em laranja, para corrida e dia a dia.'
 WHERE slug = 'nike-zoom-vomero-premium-laranja';

UPDATE products SET name = 'Nike Shox NZ Preto/Azul', slug = 'nike-shox-nz-preto-azul',
       short_description = 'Shox NZ preto com detalhes azuis e as colunas de amortecimento na sola.'
 WHERE slug = 'nike-shox-tl-branco';

COMMIT;
