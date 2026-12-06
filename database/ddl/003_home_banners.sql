-- 003: banners da página inicial. Independente das demais tabelas.
-- Se houver imagem, o texto alternativo é obrigatório (acessibilidade).
CREATE TABLE home_banners (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  title           VARCHAR(120) NOT NULL,
  subtitle        VARCHAR(255) NULL,
  cta_label       VARCHAR(40)  NULL,
  cta_url         VARCHAR(255) NULL,
  image_public_id VARCHAR(255) NULL,
  image_url       VARCHAR(500) NULL,
  image_alt       VARCHAR(160) NULL,
  position        INT NOT NULL DEFAULT 0,
  active          TINYINT(1) NOT NULL DEFAULT 1,
  starts_at       DATETIME NULL,
  ends_at         DATETIME NULL,
  is_demo         TINYINT(1) NOT NULL DEFAULT 0,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_banners_active (active, position),
  CONSTRAINT chk_banners_dates CHECK (starts_at IS NULL OR ends_at IS NULL OR ends_at > starts_at),
  CONSTRAINT chk_banners_alt CHECK (image_url IS NULL OR (image_alt IS NOT NULL AND CHAR_LENGTH(image_alt) > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
