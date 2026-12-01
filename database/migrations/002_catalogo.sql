-- 002: catálogo de produtos. A migração 001 não é alterada.
-- Convenções:
--  * Dinheiro em centavos (INT). Datas em UTC.
--  * is_demo = 1 marca registros de DEMONSTRAÇÃO (nunca devem ser confundidos com produtos reais).
--  * Exclusão lógica (deleted_at): o slug continua RESERVADO (UNIQUE vale também para excluídos),
--    assim nunca há dois produtos com a mesma URL e pedidos antigos mantêm o histórico.

CREATE TABLE brands (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(80)  NOT NULL,
  slug       VARCHAR(100) NOT NULL,
  active     TINYINT(1)   NOT NULL DEFAULT 1,
  is_demo    TINYINT(1)   NOT NULL DEFAULT 0,
  created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_brands_name (name),
  UNIQUE KEY uq_brands_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE categories (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(80)  NOT NULL,
  slug       VARCHAR(100) NOT NULL,
  position   INT          NOT NULL DEFAULT 0,
  active     TINYINT(1)   NOT NULL DEFAULT 1,
  is_demo    TINYINT(1)   NOT NULL DEFAULT 0,
  created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_categories_name (name),
  UNIQUE KEY uq_categories_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE products (
  id                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name              VARCHAR(160) NOT NULL,
  slug              VARCHAR(190) NOT NULL,
  brand_id          INT UNSIGNED NOT NULL,
  category_id       INT UNSIGNED NOT NULL,
  short_description VARCHAR(255) NULL,
  description       TEXT NULL,
  price_cents       INT UNSIGNED NOT NULL,
  promo_price_cents INT UNSIGNED NULL,
  promo_starts_at   DATETIME NULL,
  promo_ends_at     DATETIME NULL,
  status            ENUM('draft','active','inactive') NOT NULL DEFAULT 'draft',
  is_featured       TINYINT(1) NOT NULL DEFAULT 0,
  is_demo           TINYINT(1) NOT NULL DEFAULT 0,
  deleted_at        DATETIME NULL,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_products_slug (slug),
  KEY idx_products_listing (status, deleted_at, category_id, brand_id),
  KEY idx_products_price (price_cents),
  CONSTRAINT fk_products_brand    FOREIGN KEY (brand_id)    REFERENCES brands(id)     ON DELETE RESTRICT,
  CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT,
  CONSTRAINT chk_products_price CHECK (price_cents > 0),
  CONSTRAINT chk_products_promo CHECK (promo_price_cents IS NULL OR (promo_price_cents > 0 AND promo_price_cents < price_cents)),
  CONSTRAINT chk_products_promo_dates CHECK (promo_starts_at IS NULL OR promo_ends_at IS NULL OR promo_ends_at > promo_starts_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Imagens (Cloudinary): public_id (para gerenciar/apagar), url (entrega) e texto alternativo OBRIGATÓRIO.
-- Produto sem imagem usa a imagem substituta definida pela aplicação.
CREATE TABLE product_images (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  product_id BIGINT UNSIGNED NOT NULL,
  public_id  VARCHAR(255) NOT NULL,
  url        VARCHAR(500) NOT NULL,
  alt_text   VARCHAR(160) NOT NULL,
  width      SMALLINT UNSIGNED NULL,
  height     SMALLINT UNSIGNED NULL,
  position   SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_images_product_public (product_id, public_id),
  KEY idx_images_product_position (product_id, position),
  CONSTRAINT fk_images_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  CONSTRAINT chk_images_alt CHECK (CHAR_LENGTH(alt_text) > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Estoque por tamanho. Disponível = stock_qty - reserved_qty (coluna gerada, sempre coerente).
-- Reservas e baixas futuras DEVEM usar transação (ver src/utils/transaction.js).
CREATE TABLE product_variants (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  product_id    BIGINT UNSIGNED NOT NULL,
  size          DECIMAL(3,1) NOT NULL,
  sku           VARCHAR(64) NULL,
  stock_qty     INT NOT NULL DEFAULT 0,
  reserved_qty  INT NOT NULL DEFAULT 0,
  available_qty INT GENERATED ALWAYS AS (stock_qty - reserved_qty) VIRTUAL,
  active        TINYINT(1) NOT NULL DEFAULT 1,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_variants_product_size (product_id, size),
  UNIQUE KEY uq_variants_sku (sku),
  CONSTRAINT fk_variants_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  CONSTRAINT chk_variants_stock    CHECK (stock_qty >= 0),
  CONSTRAINT chk_variants_reserved CHECK (reserved_qty >= 0),
  CONSTRAINT chk_variants_reserved_le_stock CHECK (reserved_qty <= stock_qty),
  -- numeração inteira ou meio número (40 ou 40,5), de 15 a 55
  CONSTRAINT chk_variants_size CHECK (size >= 15 AND size <= 55 AND (size * 2) = FLOOR(size * 2))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
