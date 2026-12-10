-- 002: catálogo de produtos. A migração 001 não é alterada.
-- Convenções:
--  * Dinheiro em centavos (INT). Datas em UTC.
--  * is_demo = 1 marca registros de DEMONSTRAÇÃO (nunca devem ser confundidos com produtos reais).
--  * Exclusão lógica (deleted_at): o slug continua RESERVADO (UNIQUE vale também para excluídos),
--    assim nunca há dois produtos com a mesma URL e pedidos antigos mantêm o histórico.

CREATE TABLE brands (
  id         INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name       VARCHAR(80)  NOT NULL,
  slug       VARCHAR(100) NOT NULL,
  active     SMALLINT     NOT NULL DEFAULT 1,
  is_demo    SMALLINT     NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_brands_slug UNIQUE (slug)
);
-- Nome único sem diferenciar maiúsculas (como no MySQL): "Nike" e "nike" não convivem.
CREATE UNIQUE INDEX uq_brands_name ON brands (lower(name));
CREATE TRIGGER trg_brands_updated BEFORE UPDATE ON brands FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE categories (
  id         INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name       VARCHAR(80)  NOT NULL,
  slug       VARCHAR(100) NOT NULL,
  position   INT          NOT NULL DEFAULT 0,
  active     SMALLINT     NOT NULL DEFAULT 1,
  is_demo    SMALLINT     NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_categories_slug UNIQUE (slug)
);
CREATE UNIQUE INDEX uq_categories_name ON categories (lower(name));
CREATE TRIGGER trg_categories_updated BEFORE UPDATE ON categories FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE products (
  id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name              VARCHAR(160) NOT NULL,
  slug              VARCHAR(190) NOT NULL,
  brand_id          INT NOT NULL,
  category_id       INT NOT NULL,
  short_description VARCHAR(255) NULL,
  description       TEXT NULL,
  price_cents       INT NOT NULL,
  promo_price_cents INT NULL,
  promo_starts_at   TIMESTAMPTZ NULL,
  promo_ends_at     TIMESTAMPTZ NULL,
  status            VARCHAR(10) NOT NULL DEFAULT 'draft',
  is_featured       SMALLINT NOT NULL DEFAULT 0,
  is_demo           SMALLINT NOT NULL DEFAULT 0,
  deleted_at        TIMESTAMPTZ NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_products_slug UNIQUE (slug),
  CONSTRAINT fk_products_brand    FOREIGN KEY (brand_id)    REFERENCES brands(id)     ON DELETE RESTRICT,
  CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT,
  CONSTRAINT chk_products_status CHECK (status IN ('draft', 'active', 'inactive')),
  CONSTRAINT chk_products_price CHECK (price_cents > 0),
  CONSTRAINT chk_products_promo CHECK (promo_price_cents IS NULL OR (promo_price_cents > 0 AND promo_price_cents < price_cents)),
  CONSTRAINT chk_products_promo_dates CHECK (promo_starts_at IS NULL OR promo_ends_at IS NULL OR promo_ends_at > promo_starts_at)
);
CREATE INDEX idx_products_listing ON products (status, deleted_at, category_id, brand_id);
CREATE INDEX idx_products_price ON products (price_cents);
CREATE TRIGGER trg_products_updated BEFORE UPDATE ON products FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Imagens: public_id (para gerenciar/apagar), url (entrega) e texto alternativo OBRIGATÓRIO.
-- Produto sem imagem usa a imagem substituta definida pela aplicação.
CREATE TABLE product_images (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_id BIGINT NOT NULL,
  public_id  VARCHAR(255) NOT NULL,
  url        VARCHAR(500) NOT NULL,
  alt_text   VARCHAR(160) NOT NULL,
  width      INT NULL CHECK (width > 0),
  height     INT NULL CHECK (height > 0),
  position   INT NOT NULL DEFAULT 0 CHECK (position >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_images_product_public UNIQUE (product_id, public_id),
  CONSTRAINT fk_images_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  CONSTRAINT chk_images_alt CHECK (CHAR_LENGTH(alt_text) > 0)
);
CREATE INDEX idx_images_product_position ON product_images (product_id, position);

-- Estoque por tamanho. Disponível = stock_qty - reserved_qty (coluna gerada, sempre coerente).
-- Reservas e baixas DEVEM usar transação (ver src/utils/transaction.js).
CREATE TABLE product_variants (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_id    BIGINT NOT NULL,
  size          NUMERIC(3,1) NOT NULL,
  sku           VARCHAR(64) NULL,
  stock_qty     INT NOT NULL DEFAULT 0,
  reserved_qty  INT NOT NULL DEFAULT 0,
  available_qty INT GENERATED ALWAYS AS (stock_qty - reserved_qty) STORED,
  active        SMALLINT NOT NULL DEFAULT 1,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_variants_product_size UNIQUE (product_id, size),
  CONSTRAINT uq_variants_sku UNIQUE (sku),
  CONSTRAINT fk_variants_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  CONSTRAINT chk_variants_stock    CHECK (stock_qty >= 0),
  CONSTRAINT chk_variants_reserved CHECK (reserved_qty >= 0),
  CONSTRAINT chk_variants_reserved_le_stock CHECK (reserved_qty <= stock_qty),
  -- numeração inteira ou meio número (40 ou 40,5), de 15 a 55
  CONSTRAINT chk_variants_size CHECK (size >= 15 AND size <= 55 AND (size * 2) = FLOOR(size * 2))
);
CREATE TRIGGER trg_variants_updated BEFORE UPDATE ON product_variants FOR EACH ROW EXECUTE FUNCTION set_updated_at();
