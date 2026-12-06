-- PROCEDURE sp_store_setting_salvar(chave, valor): INSERT ou UPDATE de uma configuração da loja.
-- Ex.: CALL sp_store_setting_salvar('origin_cep', '01001000');
DROP PROCEDURE IF EXISTS sp_store_setting_salvar;
CREATE PROCEDURE sp_store_setting_salvar(IN p_chave VARCHAR(80), IN p_valor TEXT)
  MODIFIES SQL DATA
BEGIN
  INSERT INTO store_settings (setting_key, setting_value) VALUES (p_chave, p_valor)
  ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);
END;
