-- FUNCTION sp_admin_sessoes_limpar(): DELETE das sessões vencidas do painel. Devolve quantas apagou.
-- Ex.: SELECT sp_admin_sessoes_limpar();
CREATE OR REPLACE FUNCTION sp_admin_sessoes_limpar() RETURNS INT
  LANGUAGE plpgsql AS $$
DECLARE n INT;
BEGIN
  DELETE FROM admin_sessions WHERE expires_at < NOW();
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;
