-- DML (manutenção): apaga sessões vencidas do painel e bloqueios de login que já passaram.
-- A API já limpa aos poucos; este script é para uma faxina completa quando quiser.
--   Rode no SQL Editor do Supabase (cole o arquivo) ou: psql "$DATABASE_URL" -f database/dml/002_limpeza_sessoes_e_tentativas.sql
DELETE FROM admin_sessions WHERE expires_at < NOW();
DELETE FROM admin_login_attempts WHERE failed = 0 AND (locked_until IS NULL OR locked_until < NOW());
