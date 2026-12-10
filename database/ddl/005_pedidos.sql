-- 005: clientes, pedidos e pagamentos. As migrações anteriores não mudam.
-- Convenções: dinheiro em centavos (INT), datas em UTC.
-- Estoque: ao criar o pedido, product_variants.reserved_qty += quantidade;
-- pagamento aprovado baixa stock_qty e reserved_qty; recusado/expirado devolve só reserved_qty.

-- Compra sem cadastro: cliente identificado pelo e-mail. Login de cliente vem numa etapa futura.
CREATE TABLE customers (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email      VARCHAR(190) NOT NULL,
  name       VARCHAR(120) NOT NULL,
  cpf        CHAR(11)     NOT NULL, -- só dígitos, validado na API
  phone      VARCHAR(20)  NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_customers_email UNIQUE (email)
);
CREATE INDEX idx_customers_cpf ON customers (cpf);
CREATE TRIGGER trg_customers_updated BEFORE UPDATE ON customers FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE orders (
  id                     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code                   VARCHAR(16) NOT NULL, -- público (ex.: CH-7K2Q9MXA); o id interno nunca aparece para o cliente
  customer_id            BIGINT NOT NULL,
  status                 VARCHAR(20) NOT NULL DEFAULT 'pending_payment',
  payment_method         VARCHAR(10) NOT NULL,
  subtotal_cents         INT NOT NULL CHECK (subtotal_cents >= 0),
  shipping_cents         INT NOT NULL CHECK (shipping_cents >= 0),
  discount_cents         INT NOT NULL DEFAULT 0 CHECK (discount_cents >= 0),
  total_cents            INT NOT NULL CHECK (total_cents >= 0),
  -- Endereço COPIADO no pedido (o histórico não muda se o cliente mudar de endereço)
  recipient_name         VARCHAR(120) NOT NULL,
  cep                    CHAR(8)      NOT NULL,
  street                 VARCHAR(160) NOT NULL,
  number                 VARCHAR(20)  NOT NULL,
  complement             VARCHAR(80)  NULL,
  district               VARCHAR(80)  NOT NULL,
  city                   VARCHAR(80)  NOT NULL,
  uf                     CHAR(2)      NOT NULL,
  shipping_carrier       VARCHAR(60)  NOT NULL,
  shipping_service       VARCHAR(60)  NOT NULL,
  shipping_service_id    VARCHAR(20)  NOT NULL,
  shipping_days          INT NULL CHECK (shipping_days >= 0),
  tracking_code          VARCHAR(40)  NULL,
  reservation_expires_at TIMESTAMPTZ NOT NULL,
  paid_at                TIMESTAMPTZ NULL,
  canceled_at            TIMESTAMPTZ NULL,
  idempotency_key        CHAR(36) NOT NULL, -- enviado pelo navegador: clique duplo não gera dois pedidos
  created_at             TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_orders_code UNIQUE (code),
  CONSTRAINT uq_orders_idempotency UNIQUE (idempotency_key),
  CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE RESTRICT,
  CONSTRAINT chk_orders_status CHECK (status IN ('pending_payment','paid','canceled','expired','shipped','delivered','refunded')),
  CONSTRAINT chk_orders_method CHECK (payment_method IN ('pix','card')),
  CONSTRAINT chk_orders_total CHECK (total_cents = subtotal_cents + shipping_cents - discount_cents),
  CONSTRAINT chk_orders_cep CHECK (cep ~ '^[0-9]{8}$')
);
CREATE INDEX idx_orders_customer ON orders (customer_id);
CREATE INDEX idx_orders_pending ON orders (status, reservation_expires_at);
CREATE TRIGGER trg_orders_updated BEFORE UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Itens com CÓPIA de nome, tamanho, SKU e preço: o pedido não muda se o produto mudar ou for excluído.
CREATE TABLE order_items (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id         BIGINT NOT NULL,
  product_id       BIGINT NOT NULL,
  variant_id       BIGINT NOT NULL,
  product_name     VARCHAR(160) NOT NULL,
  size             NUMERIC(3,1) NOT NULL,
  sku              VARCHAR(64)  NULL,
  unit_price_cents INT NOT NULL CHECK (unit_price_cents >= 0),
  quantity         INT NOT NULL,
  line_total_cents INT NOT NULL,
  CONSTRAINT uq_items_order_variant UNIQUE (order_id, variant_id),
  CONSTRAINT fk_items_order   FOREIGN KEY (order_id)   REFERENCES orders(id)           ON DELETE RESTRICT,
  CONSTRAINT fk_items_product FOREIGN KEY (product_id) REFERENCES products(id)         ON DELETE RESTRICT,
  CONSTRAINT fk_items_variant FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE RESTRICT,
  CONSTRAINT chk_items_qty   CHECK (quantity BETWEEN 1 AND 5),
  CONSTRAINT chk_items_total CHECK (line_total_cents = unit_price_cents * quantity)
);

-- Uma linha por tentativa de pagamento (cartão recusado + nova tentativa = duas linhas).
CREATE TABLE payments (
  id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id            BIGINT NOT NULL,
  provider            VARCHAR(20) NOT NULL,
  provider_payment_id VARCHAR(40) NOT NULL,
  method              VARCHAR(10) NOT NULL CHECK (method IN ('pix','card')),
  status              VARCHAR(30) NOT NULL, -- status do provedor (pending, approved, rejected...)
  status_detail       VARCHAR(80) NULL,
  amount_cents        INT NOT NULL CHECK (amount_cents >= 0),
  installments        SMALLINT NOT NULL DEFAULT 1 CHECK (installments >= 1),
  card_brand          VARCHAR(30) NULL,
  card_last4          CHAR(4) NULL,
  pix_qr_code         TEXT NULL, -- "copia e cola"
  pix_qr_code_base64  TEXT NULL,
  pix_expires_at      TIMESTAMPTZ NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_payments_provider_id UNIQUE (provider, provider_payment_id),
  CONSTRAINT fk_payments_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE RESTRICT
);
CREATE INDEX idx_payments_order ON payments (order_id);
CREATE TRIGGER trg_payments_updated BEFORE UPDATE ON payments FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Cada aviso (webhook) recebido. O id único impede processar o mesmo aviso duas vezes.
CREATE TABLE payment_events (
  id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  provider          VARCHAR(20) NOT NULL,
  provider_event_id VARCHAR(80) NOT NULL,
  payload           JSONB NOT NULL,
  processed_at      TIMESTAMPTZ NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_payment_events UNIQUE (provider, provider_event_id)
);

CREATE TABLE order_status_history (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id    BIGINT NOT NULL,
  from_status VARCHAR(20) NULL,
  to_status   VARCHAR(20) NOT NULL,
  note        VARCHAR(255) NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_history_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE RESTRICT
);
CREATE INDEX idx_history_order ON order_status_history (order_id);
