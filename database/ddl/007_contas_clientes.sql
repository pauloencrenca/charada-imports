-- 007: contas de cliente da loja (login com e-mail e senha) e as sessões delas.
-- Fica separada de customers (dados de quem já comprou, gravados no checkout) para não mexer nos pedidos.
-- Igual ao painel: o cookie guarda um token aleatório e aqui fica só o HASH (sha256) dele.
CREATE TABLE customer_accounts (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(120) NOT NULL,
  email         VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  active        TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at DATETIME NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_customer_accounts_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE customer_sessions (
  token_hash  CHAR(64) NOT NULL PRIMARY KEY,
  account_id  BIGINT UNSIGNED NOT NULL,
  expires_at  DATETIME NOT NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_customer_sessions_account (account_id),
  KEY idx_customer_sessions_expires (expires_at),
  CONSTRAINT fk_customer_sessions_account FOREIGN KEY (account_id) REFERENCES customer_accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
