-- FUNCTION fn_validacao_cpf_cnpj(documento): 'CPF', 'CNPJ' ou NULL (inválido).
-- Mesma regra da API (backend/src/domain/documento.domain.js):
--  * até 11 caracteres = CPF, SOMENTE números;
--  * 14 caracteres = CNPJ alfanumérico (12 letras/números + 2 dígitos verificadores; valor = ASCII - 48).
-- Ex.: SELECT fn_validacao_cpf_cnpj('529.982.247-25'), fn_validacao_cpf_cnpj('12.ABC.345/01DE-35');
CREATE OR REPLACE FUNCTION fn_validacao_cpf_cnpj(p_doc TEXT) RETURNS VARCHAR(4)
  LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
  d TEXT := upper(translate(coalesce(p_doc, ''), '.-/ ', ''));
  soma INT;
  resto INT;
  dv1 INT;
  dv2 INT;
BEGIN
  IF length(d) <= 11 THEN
    IF d !~ '^[0-9]{11}$' OR replace(d, left(d, 1), '') = '' THEN RETURN NULL; END IF;
    soma := 0;
    FOR i IN 1..9 LOOP soma := soma + substr(d, i, 1)::INT * (11 - i); END LOOP;
    dv1 := (soma * 10) % 11; IF dv1 = 10 THEN dv1 := 0; END IF;
    soma := 0;
    FOR i IN 1..10 LOOP soma := soma + substr(d, i, 1)::INT * (12 - i); END LOOP;
    dv2 := (soma * 10) % 11; IF dv2 = 10 THEN dv2 := 0; END IF;
    RETURN CASE WHEN dv1 = substr(d, 10, 1)::INT AND dv2 = substr(d, 11, 1)::INT THEN 'CPF' END;
  END IF;

  IF d !~ '^[0-9A-Z]{12}[0-9]{2}$' OR replace(d, left(d, 1), '') = '' THEN RETURN NULL; END IF;
  -- pesos 5,4,3,2,9,8,7,6,5,4,3,2 (DV1) e 6,5,4,3,2,9,8,7,6,5,4,3,2 (DV2)
  soma := 0;
  FOR i IN 1..12 LOOP
    soma := soma + (ascii(substr(d, i, 1)) - 48) * CASE WHEN i <= 4 THEN 6 - i ELSE 14 - i END;
  END LOOP;
  resto := soma % 11; dv1 := CASE WHEN resto < 2 THEN 0 ELSE 11 - resto END;
  soma := 0;
  FOR i IN 1..13 LOOP
    soma := soma + (ascii(substr(d, i, 1)) - 48) * CASE WHEN i <= 5 THEN 7 - i ELSE 15 - i END;
  END LOOP;
  resto := soma % 11; dv2 := CASE WHEN resto < 2 THEN 0 ELSE 11 - resto END;
  RETURN CASE WHEN dv1 = substr(d, 13, 1)::INT AND dv2 = substr(d, 14, 1)::INT THEN 'CNPJ' END;
END $$;
