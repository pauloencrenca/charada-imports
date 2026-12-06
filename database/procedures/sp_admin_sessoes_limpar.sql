-- PROCEDURE sp_admin_sessoes_limpar(): DELETE das sessões vencidas do painel. Devolve quantas apagou.
-- Ex.: CALL sp_admin_sessoes_limpar();
DROP PROCEDURE IF EXISTS sp_admin_sessoes_limpar;
CREATE PROCEDURE sp_admin_sessoes_limpar()
  MODIFIES SQL DATA
BEGIN
  DELETE FROM admin_sessions WHERE expires_at < UTC_TIMESTAMP();
  SELECT ROW_COUNT() AS sessoes_apagadas;
END;
