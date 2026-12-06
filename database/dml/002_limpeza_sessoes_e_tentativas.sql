-- DML (manutenção): apaga sessões vencidas do painel e bloqueios de login que já passaram.
-- A API já limpa aos poucos; este script é para uma faxina completa quando quiser.
--   mysql -u charada -p charada_dev < database/dml/002_limpeza_sessoes_e_tentativas.sql
DELETE FROM admin_sessions WHERE expires_at < UTC_TIMESTAMP();
DELETE FROM admin_login_attempts WHERE failed = 0 AND (locked_until IS NULL OR locked_until < UTC_TIMESTAMP());
