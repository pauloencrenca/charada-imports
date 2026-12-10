-- FUNCTION sp_pedido_consultar(codigo): pedido, itens e último pagamento num JSON só (para conferência manual).
-- Ex.: SELECT jsonb_pretty(sp_pedido_consultar('CH-7K2Q9MXA'));
CREATE OR REPLACE FUNCTION sp_pedido_consultar(p_codigo TEXT) RETURNS JSONB
  LANGUAGE sql STABLE AS $$
  SELECT jsonb_build_object(
    'pedido', to_jsonb(x) - 'id',
    'itens', (SELECT coalesce(jsonb_agg(jsonb_build_object('produto', i.product_name, 'tamanho', i.size, 'quantidade', i.quantity,
                'preco_unitario_centavos', i.unit_price_cents, 'total_centavos', i.line_total_cents) ORDER BY i.id), '[]')
              FROM order_items i WHERE i.order_id = x.id),
    'pagamento', (SELECT to_jsonb(p) FROM (SELECT provider_payment_id, status, status_detail, amount_cents, created_at
                  FROM payments WHERE order_id = x.id ORDER BY id DESC LIMIT 1) p))
  FROM (SELECT o.id, o.code, o.status, o.payment_method, o.total_cents, o.created_at, c.name AS cliente, c.email,
               c.cpf AS documento, o.recipient_name, o.cep, o.street, o.number, o.complement, o.district, o.city, o.uf, o.tracking_code
        FROM orders o JOIN customers c ON c.id = o.customer_id WHERE o.code = p_codigo) x
$$;
