-- PROCEDURE sp_pedido_consultar(codigo): SELECT do pedido, itens e último pagamento (para conferência manual).
-- Ex.: CALL sp_pedido_consultar('CH-7K2Q9MXA');
DROP PROCEDURE IF EXISTS sp_pedido_consultar;
CREATE PROCEDURE sp_pedido_consultar(IN p_codigo VARCHAR(16))
  READS SQL DATA
BEGIN
  SELECT o.code, o.status, o.payment_method, o.total_cents, o.created_at, c.name AS cliente, c.email, c.cpf AS documento,
         o.recipient_name, o.cep, o.street, o.number, o.complement, o.district, o.city, o.uf, o.tracking_code
  FROM orders o JOIN customers c ON c.id = o.customer_id WHERE o.code = p_codigo;
  SELECT i.product_name, i.size, i.quantity, i.unit_price_cents, i.line_total_cents
  FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.code = p_codigo ORDER BY i.id;
  SELECT p.provider_payment_id, p.status, p.status_detail, p.amount_cents, p.created_at
  FROM payments p JOIN orders o ON o.id = p.order_id WHERE o.code = p_codigo ORDER BY p.id DESC LIMIT 1;
END;
