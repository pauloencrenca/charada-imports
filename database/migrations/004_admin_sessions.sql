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

-- Tentativas de login erradas por conta E por IP: 5 erros travam só aquele IP por 15 minutos.
-- Assim quem conhece o e-mail do admin não consegue trancá-lo fora do painel a partir de outra rede.
CREATE TABLE admin_login_attempts (
  admin_user_id BIGINT UNSIGNED NOT NULL,
  ip            VARCHAR(45) NOT NULL,
  failed        INT UNSIGNED NOT NULL DEFAULT 0,
  locked_until  DATETIME NULL,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (admin_user_id, ip),
  CONSTRAINT fk_admin_attempts_admin FOREIGN KEY (admin_user_id) REFERENCES admin_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
