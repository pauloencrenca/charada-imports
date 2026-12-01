-- 005: clientes, pedidos e pagamentos. As migrações anteriores não mudam.
-- Convenções: dinheiro em centavos (INT), datas em UTC.
-- Estoque: ao criar o pedido, product_variants.reserved_qty += quantidade;
-- pagamento aprovado baixa stock_qty e reserved_qty; recusado/expirado devolve só reserved_qty.

-- Compra sem cadastro: cliente identificado pelo e-mail. Login de cliente vem numa etapa futura.
CREATE TABLE customers (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  email      VARCHAR(190) NOT NULL,
  name       VARCHAR(120) NOT NULL,
  cpf        CHAR(11)     NOT NULL, -- só dígitos, validado na API
  phone      VARCHAR(20)  NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_customers_email (email),
  KEY idx_customers_cpf (cpf)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE orders (
  id                     BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  code                   VARCHAR(16) NOT NULL, -- público (ex.: CH-7K2Q9MXA); o id interno nunca aparece para o cliente
  customer_id            BIGINT UNSIGNED NOT NULL,
  status                 ENUM('pending_payment','paid','canceled','expired','shipped','delivered','refunded') NOT NULL DEFAULT 'pending_payment',
  payment_method         ENUM('pix','card') NOT NULL,
  subtotal_cents         INT UNSIGNED NOT NULL,
  shipping_cents         INT UNSIGNED NOT NULL,
  discount_cents         INT UNSIGNED NOT NULL DEFAULT 0,
  total_cents            INT UNSIGNED NOT NULL,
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
  shipping_days          SMALLINT UNSIGNED NULL,
  tracking_code          VARCHAR(40)  NULL,
  reservation_expires_at DATETIME NOT NULL,
  paid_at                DATETIME NULL,
  canceled_at            DATETIME NULL,
  idempotency_key        CHAR(36) NOT NULL, -- enviado pelo navegador: clique duplo não gera dois pedidos
  created_at             TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at             TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_orders_code (code),
  UNIQUE KEY uq_orders_idempotency (idempotency_key),
  KEY idx_orders_customer (customer_id),
  KEY idx_orders_pending (status, reservation_expires_at),
  CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE RESTRICT,
  CONSTRAINT chk_orders_total CHECK (total_cents = subtotal_cents + shipping_cents - discount_cents),
  CONSTRAINT chk_orders_cep CHECK (cep REGEXP '^[0-9]{8}$')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Itens com CÓPIA de nome, tamanho, SKU e preço: o pedido não muda se o produto mudar ou for excluído.
CREATE TABLE order_items (
  id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  order_id         BIGINT UNSIGNED NOT NULL,
  product_id       BIGINT UNSIGNED NOT NULL,
  variant_id       BIGINT UNSIGNED NOT NULL,
  product_name     VARCHAR(160) NOT NULL,
  size             DECIMAL(3,1) NOT NULL,
  sku              VARCHAR(64)  NULL,
  unit_price_cents INT UNSIGNED NOT NULL,
  quantity         SMALLINT UNSIGNED NOT NULL,
  line_total_cents INT UNSIGNED NOT NULL,
  UNIQUE KEY uq_items_order_variant (order_id, variant_id),
  CONSTRAINT fk_items_order   FOREIGN KEY (order_id)   REFERENCES orders(id)           ON DELETE RESTRICT,
  CONSTRAINT fk_items_product FOREIGN KEY (product_id) REFERENCES products(id)         ON DELETE RESTRICT,
  CONSTRAINT fk_items_variant FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE RESTRICT,
  CONSTRAINT chk_items_qty   CHECK (quantity BETWEEN 1 AND 5),
  CONSTRAINT chk_items_total CHECK (line_total_cents = unit_price_cents * quantity)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Uma linha por tentativa de pagamento (cartão recusado + nova tentativa = duas linhas).
CREATE TABLE payments (
  id                  BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  order_id            BIGINT UNSIGNED NOT NULL,
  provider            VARCHAR(20) NOT NULL,
  provider_payment_id VARCHAR(40) NOT NULL,
  method              ENUM('pix','card') NOT NULL,
  status              VARCHAR(30) NOT NULL, -- status do provedor (pending, approved, rejected...)
  status_detail       VARCHAR(80) NULL,
  amount_cents        INT UNSIGNED NOT NULL,
  installments        TINYINT UNSIGNED NOT NULL DEFAULT 1,
  card_brand          VARCHAR(30) NULL,
  card_last4          CHAR(4) NULL,
  pix_qr_code         TEXT NULL, -- "copia e cola"
  pix_qr_code_base64  MEDIUMTEXT NULL,
  pix_expires_at      DATETIME NULL,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_payments_provider_id (provider, provider_payment_id),
  KEY idx_payments_order (order_id),
  CONSTRAINT fk_payments_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Cada aviso (webhook) recebido. O id único impede processar o mesmo aviso duas vezes.
CREATE TABLE payment_events (
  id                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  provider          VARCHAR(20) NOT NULL,
  provider_event_id VARCHAR(80) NOT NULL,
  payload           JSON NOT NULL,
  processed_at      DATETIME NULL,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_payment_events (provider, provider_event_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE order_status_history (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  order_id    BIGINT UNSIGNED NOT NULL,
  from_status VARCHAR(20) NULL,
  to_status   VARCHAR(20) NOT NULL,
  note        VARCHAR(255) NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_history_order (order_id),
  CONSTRAINT fk_history_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
