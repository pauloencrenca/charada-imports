-- 001: base do sistema (Postgres). As demais tabelas (produtos, pedidos...) entram com cada módulo.
-- Convenções: datas em timestamptz (UTC); "flags" como SMALLINT 0/1 (o código compara com 1 e 0).

-- updated_at automático (equivale ao ON UPDATE CURRENT_TIMESTAMP do MySQL): ligado por trigger em cada tabela.
CREATE FUNCTION set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := CURRENT_TIMESTAMP;
  RETURN NEW;
END $$;

-- Configurações da loja (CEP de origem, remetente etc., editáveis pelo painel)
CREATE TABLE store_settings (
  setting_key   VARCHAR(80) NOT NULL PRIMARY KEY,
  setting_value TEXT NULL,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TRIGGER trg_store_settings_updated BEFORE UPDATE ON store_settings FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Conta do proprietário
CREATE TABLE admin_users (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email         VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  active        SMALLINT NOT NULL DEFAULT 1,
  failed_logins INT NOT NULL DEFAULT 0 CHECK (failed_logins >= 0),
  locked_until  TIMESTAMPTZ NULL,
  last_login_at TIMESTAMPTZ NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Histórico das ações administrativas
CREATE TABLE audit_logs (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  admin_user_id BIGINT NULL,
  action        VARCHAR(100) NOT NULL,
  entity        VARCHAR(60) NULL,
  entity_id     VARCHAR(64) NULL,
  details       JSONB NULL,
  ip            VARCHAR(45) NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_audit_admin FOREIGN KEY (admin_user_id) REFERENCES admin_users(id) ON DELETE SET NULL
);
CREATE INDEX idx_audit_entity ON audit_logs (entity, entity_id);
CREATE INDEX idx_audit_created ON audit_logs (created_at);
