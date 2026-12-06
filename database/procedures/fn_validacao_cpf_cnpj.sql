-- FUNCTION fn_validacao_cpf_cnpj(documento): 'CPF', 'CNPJ' ou NULL (inválido).
-- Mesma regra da API (backend/src/domain/documento.domain.js):
--  * até 11 caracteres = CPF, SOMENTE números;
--  * 14 caracteres = CNPJ alfanumérico (12 letras/números + 2 dígitos verificadores; valor = ASCII - 48).
-- Ex.: SELECT fn_validacao_cpf_cnpj('529.982.247-25'), fn_validacao_cpf_cnpj('12.ABC.345/01DE-35');
DROP FUNCTION IF EXISTS fn_validacao_cpf_cnpj;
CREATE FUNCTION fn_validacao_cpf_cnpj(p_doc VARCHAR(32)) RETURNS VARCHAR(4)
  DETERMINISTIC NO SQL
BEGIN
  DECLARE d VARCHAR(32);
  DECLARE i, soma, resto, dv1, dv2 INT;
  -- "todos os caracteres iguais" com REPLACE: REPEAT(LEFT(d,1),n) sobre a própria variável altera d no MySQL 8 (bug de buffer).
  SET d = UPPER(REPLACE(REPLACE(REPLACE(REPLACE(IFNULL(p_doc, ''), '.', ''), '-', ''), '/', ''), ' ', ''));

  IF CHAR_LENGTH(d) <= 11 THEN
    IF d NOT REGEXP '^[0-9]{11}$' OR REPLACE(d, SUBSTRING(d, 1, 1), '') = '' THEN RETURN NULL; END IF;
    SET soma = 0, i = 1;
    WHILE i <= 9 DO SET soma = soma + CAST(SUBSTRING(d, i, 1) AS UNSIGNED) * (11 - i); SET i = i + 1; END WHILE;
    SET dv1 = (soma * 10) % 11; IF dv1 = 10 THEN SET dv1 = 0; END IF;
    SET soma = 0, i = 1;
    WHILE i <= 10 DO SET soma = soma + CAST(SUBSTRING(d, i, 1) AS UNSIGNED) * (12 - i); SET i = i + 1; END WHILE;
    SET dv2 = (soma * 10) % 11; IF dv2 = 10 THEN SET dv2 = 0; END IF;
    RETURN IF(dv1 = CAST(SUBSTRING(d, 10, 1) AS UNSIGNED) AND dv2 = CAST(SUBSTRING(d, 11, 1) AS UNSIGNED), 'CPF', NULL);
  END IF;

  IF d NOT REGEXP '^[0-9A-Z]{12}[0-9]{2}$' OR REPLACE(d, SUBSTRING(d, 1, 1), '') = '' THEN RETURN NULL; END IF;
  -- pesos 5,4,3,2,9,8,7,6,5,4,3,2 (DV1) e 6,5,4,3,2,9,8,7,6,5,4,3,2 (DV2)
  SET soma = 0, i = 1;
  WHILE i <= 12 DO
    SET soma = soma + (ASCII(SUBSTRING(d, i, 1)) - 48) * IF(i <= 4, 6 - i, 14 - i);
    SET i = i + 1;
  END WHILE;
  SET resto = soma % 11; SET dv1 = IF(resto < 2, 0, 11 - resto);
  SET soma = 0, i = 1;
  WHILE i <= 13 DO
    SET soma = soma + (ASCII(SUBSTRING(d, i, 1)) - 48) * IF(i <= 5, 7 - i, 15 - i);
    SET i = i + 1;
  END WHILE;
  SET resto = soma % 11; SET dv2 = IF(resto < 2, 0, 11 - resto);
  RETURN IF(dv1 = CAST(SUBSTRING(d, 13, 1) AS UNSIGNED) AND dv2 = CAST(SUBSTRING(d, 14, 1) AS UNSIGNED), 'CNPJ', NULL);
END;
