-- DML (manutenção, roda UMA vez quando precisar): configurações da loja.
-- Troque os valores antes de rodar. Pode rodar de novo: atualiza o valor se a chave já existe.
--   mysql -u charada -p charada_dev < database/dml/001_configuracoes_loja.sql
INSERT INTO store_settings (setting_key, setting_value) VALUES
  ('origin_cep', '01001000'),          -- CEP de onde saem as encomendas (só números)
  ('card_max_installments', '3')       -- máximo de parcelas no cartão (1 a 12)
ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);
