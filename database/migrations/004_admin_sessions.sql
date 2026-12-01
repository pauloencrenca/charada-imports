-- 004: sessões do painel administrativo. A 001 (admin_users, audit_logs) não muda.
-- O cookie guarda um token aleatório; aqui fica só o HASH (sha256) dele: vazar a tabela não vaza sessões.
-- Sair (logout) apaga a linha, então a sessão deixa de valer na hora.
CREATE TABLE admin_sessions (
  token_hash    CHAR(64) NOT NULL PRIMARY KEY,
  admin_user_id BIGINT UNSIGNED NOT NULL,
  expires_at    DATETIME NOT NULL,
  ip            VARCHAR(45) NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_admin_sessions_admin (admin_user_id),
  KEY idx_admin_sessions_expires (expires_at),
  CONSTRAINT fk_admin_sessions_admin FOREIGN KEY (admin_user_id) REFERENCES admin_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
