-- PROCEDURE sp_store_setting_salvar(chave, valor): INSERT ou UPDATE de uma configuração da loja.
-- Ex.: CALL sp_store_setting_salvar('origin_cep', '01001000');
CREATE OR REPLACE PROCEDURE sp_store_setting_salvar(p_chave TEXT, p_valor TEXT)
  LANGUAGE sql AS $$
  INSERT INTO store_settings (setting_key, setting_value) VALUES (p_chave, p_valor)
  ON CONFLICT (setting_key) DO UPDATE SET setting_value = EXCLUDED.setting_value;
$$;
