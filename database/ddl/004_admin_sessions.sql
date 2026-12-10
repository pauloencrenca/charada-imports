-- 004: sessões do painel administrativo. A 001 (admin_users, audit_logs) não muda.
-- O cookie guarda um token aleatório; aqui fica só o HASH (sha256) dele: vazar a tabela não vaza sessões.
-- Sair (logout) apaga a linha, então a sessão deixa de valer na hora.
CREATE TABLE admin_sessions (
  token_hash    CHAR(64) NOT NULL PRIMARY KEY,
  admin_user_id BIGINT NOT NULL,
  expires_at    TIMESTAMPTZ NOT NULL,
  ip            VARCHAR(45) NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_admin_sessions_admin FOREIGN KEY (admin_user_id) REFERENCES admin_users(id) ON DELETE CASCADE
);
CREATE INDEX idx_admin_sessions_admin ON admin_sessions (admin_user_id);
CREATE INDEX idx_admin_sessions_expires ON admin_sessions (expires_at);

-- Tentativas de login erradas por conta E por IP: 5 erros travam só aquele IP por 15 minutos.
-- Assim quem conhece o e-mail do admin não consegue trancá-lo fora do painel a partir de outra rede.
CREATE TABLE admin_login_attempts (
  admin_user_id BIGINT NOT NULL,
  ip            VARCHAR(45) NOT NULL,
  failed        INT NOT NULL DEFAULT 0 CHECK (failed >= 0),
  locked_until  TIMESTAMPTZ NULL,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (admin_user_id, ip),
  CONSTRAINT fk_admin_attempts_admin FOREIGN KEY (admin_user_id) REFERENCES admin_users(id) ON DELETE CASCADE
);
CREATE TRIGGER trg_login_attempts_updated BEFORE UPDATE ON admin_login_attempts FOR EACH ROW EXECUTE FUNCTION set_updated_at();
