-- 006: o documento do cliente passa a aceitar CPF (11 números) ou CNPJ (14 caracteres, alfanumérico desde 2026).
-- A coluna continua se chamando cpf para não mexer nos dados já gravados; a validação fica na API
-- (domain/documento.domain.js) e na função fn_validacao_cpf_cnpj (database/procedures).
ALTER TABLE customers MODIFY cpf VARCHAR(14) NOT NULL COMMENT 'CPF (11 números) ou CNPJ (14, letras e números), sem pontuação';
