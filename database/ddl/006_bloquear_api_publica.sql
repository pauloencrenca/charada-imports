-- 006: no Supabase, toda tabela do schema "public" também fica acessível pela API pública (chave "anon").
-- A loja NÃO usa essa API: o backend conecta direto no banco com o usuário dono das tabelas, que
-- ignora RLS. Ligar RLS sem nenhuma política faz a API pública negar tudo. Tabela nova = repetir isto.
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = current_schema() LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;
