-- 008: contas de cliente da loja (login com e-mail e senha) e as sessões delas.
-- Fica separada de customers (dados de quem já comprou, gravados no checkout) para não mexer nos pedidos.
-- Igual ao painel: o cookie guarda um token aleatório e aqui fica só o HASH (sha256) dele.
-- O e-mail chega sempre em minúsculas (validação da API).
CREATE TABLE customer_accounts (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name          VARCHAR(120) NOT NULL,
  email         VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  active        SMALLINT NOT NULL DEFAULT 1,
  last_login_at TIMESTAMPTZ NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_customer_accounts_email UNIQUE (email)
);

CREATE TABLE customer_sessions (
  token_hash  CHAR(64) NOT NULL PRIMARY KEY,
  account_id  BIGINT NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_customer_sessions_account FOREIGN KEY (account_id) REFERENCES customer_accounts(id) ON DELETE CASCADE
);
CREATE INDEX idx_customer_sessions_account ON customer_sessions (account_id);
CREATE INDEX idx_customer_sessions_expires ON customer_sessions (expires_at);

-- Mesma regra da 006: a API pública do Supabase (chave anon) não enxerga estas tabelas.
ALTER TABLE customer_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_sessions ENABLE ROW LEVEL SECURITY;
