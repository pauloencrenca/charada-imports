-- Roda por último (ordem alfabética). No Supabase, toda function do schema "public" também fica exposta pela
-- API pública (/rest/v1/rpc, chave anon). Estas são só para manutenção: ninguém além do dono do banco executa.
DO $$
DECLARE f regprocedure;
BEGIN
  FOR f IN SELECT p.oid::regprocedure FROM pg_proc p
           WHERE p.pronamespace = current_schema()::regnamespace
             AND p.proname IN ('fn_validacao_cpf_cnpj', 'sp_admin_sessoes_limpar', 'sp_pedido_consultar', 'sp_store_setting_salvar') LOOP
    EXECUTE format('REVOKE ALL ON ROUTINE %s FROM PUBLIC', f);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN EXECUTE format('REVOKE ALL ON ROUTINE %s FROM anon', f); END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN EXECUTE format('REVOKE ALL ON ROUTINE %s FROM authenticated', f); END IF;
  END LOOP;
END $$;
