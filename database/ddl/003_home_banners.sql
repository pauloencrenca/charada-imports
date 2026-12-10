-- 003: banners da página inicial. Independente das demais tabelas.
-- Se houver imagem, o texto alternativo é obrigatório (acessibilidade).
CREATE TABLE home_banners (
  id              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title           VARCHAR(120) NOT NULL,
  subtitle        VARCHAR(255) NULL,
  cta_label       VARCHAR(40)  NULL,
  cta_url         VARCHAR(255) NULL,
  image_public_id VARCHAR(255) NULL,
  image_url       VARCHAR(500) NULL,
  image_alt       VARCHAR(160) NULL,
  position        INT NOT NULL DEFAULT 0,
  active          SMALLINT NOT NULL DEFAULT 1,
  starts_at       TIMESTAMPTZ NULL,
  ends_at         TIMESTAMPTZ NULL,
  is_demo         SMALLINT NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_banners_dates CHECK (starts_at IS NULL OR ends_at IS NULL OR ends_at > starts_at),
  CONSTRAINT chk_banners_alt CHECK (image_url IS NULL OR (image_alt IS NOT NULL AND CHAR_LENGTH(image_alt) > 0))
);
CREATE INDEX idx_banners_active ON home_banners (active, position);
CREATE TRIGGER trg_banners_updated BEFORE UPDATE ON home_banners FOR EACH ROW EXECUTE FUNCTION set_updated_at();
