'use client';
import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { shopApi, sizeLabel, brl } from '../../../lib/shop';
import { whatsappUrl } from '../../../lib/whatsapp';

const STATUS = {
  pending_payment: 'Aguardando pagamento',
  paid: 'Pagamento aprovado',
  shipped: 'Enviado',
  delivered: 'Entregue',
  canceled: 'Cancelado',
  expired: 'Expirado (o prazo de pagamento acabou)',
  refunded: 'Reembolsado',
};

export default function Pedido({ params }) {
  const { code } = use(params);
  const [order, setOrder] = useState(null);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);

  // Enquanto aguarda pagamento, confere de novo a cada 10 s (o aviso do Mercado Pago chega pela API).
  useEffect(() => {
    let live = true;
    let timer;
    const load = () => shopApi(`/orders/${encodeURIComponent(code)}`)
      .then((o) => { if (!live) return; setOrder(o); setError(null); if (o.status === 'pending_payment') timer = setTimeout(load, 10000); })
      .catch((e) => { if (!live) return; setError(e.status === 404 || e.status === 400 ? 'Pedido não encontrado.' : e.message); if (e.status !== 404 && e.status !== 400) timer = setTimeout(load, 20000); });
    load();
    return () => { live = false; clearTimeout(timer); };
  }, [code]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(order.payment.pix.qrCode); setCopied(true); } catch { /* o cliente copia à mão */ }
  };

  if (!order) {
    return (
      <>
        <h1 className="titulo-pagina">Pedido {code}</h1>
        {error ? <p className="erro" role="alert">{error}</p> : <p className="muted">Carregando…</p>}
        {error === 'Pedido não encontrado.' && <p><Link href="/" className="botao botao-contorno">Voltar à loja</Link></p>}
      </>
    );
  }

  const pix = order.payment?.pix;
  const paid = ['paid', 'shipped', 'delivered'].includes(order.status);
  return (
    <>
      <h1 className="titulo-pagina">Pedido {order.code}</h1>
      <div className="compra">
        <div className="compra-principal">
          <section className="etapa">
            <p className={`status-pedido ${paid ? 'ok' : order.status === 'pending_payment' ? '' : 'erro'}`} aria-live="polite">{STATUS[order.status] ?? order.status}</p>
            <p className="muted">Pagamento por {order.paymentMethod === 'pix' ? 'Pix' : 'cartão de crédito'}{order.payment?.status ? ` · situação no Mercado Pago: ${order.payment.status}` : ''}</p>
            {order.status === 'pending_payment' && <p>O pedido só é confirmado quando o Mercado Pago avisar a loja que o pagamento foi aprovado. Esta página se atualiza sozinha.</p>}
            {paid && <p>Pagamento confirmado. Guarde o código do pedido para acompanhar por aqui.</p>}
            {order.shipping?.trackingCode && <p>Código de rastreio: <strong>{order.shipping.trackingCode}</strong></p>}
            {pix && (
              <div className="pix">
                {pix.qrCodeBase64 && <img src={`data:image/png;base64,${pix.qrCodeBase64}`} alt="QR Code do Pix" width="220" height="220" />}
                <div className="pix-texto">
                  <p>Abra o app do seu banco, escolha <strong>Pix</strong> e leia o QR Code, ou use o código copia e cola.</p>
                  <textarea readOnly value={pix.qrCode} aria-label="Código Pix copia e cola" rows={3} />
                  <button type="button" className="botao botao-sinal" onClick={copy}>{copied ? 'Código copiado' : 'Copiar código Pix'}</button>
                  {pix.expiresAt && <p className="muted">Pague até {new Date(pix.expiresAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}. Valor: {brl(order.totalCents)}.</p>}
                </div>
              </div>
            )}
            {['canceled', 'expired'].includes(order.status) && <Link href="/produtos" className="botao botao-contorno">Voltar à loja</Link>}
          </section>
        </div>
        <aside className="resumo">
          <h2 className="titulo-secao">Resumo</h2>
          {order.items.map((i, n) => (
            <div key={n} className="resumo-linha">
              <span>{i.name}<br /><span className="muted">Tam. {sizeLabel(i.size)} · {i.quantity} {i.quantity === 1 ? 'par' : 'pares'}</span></span>
              <span className="preco">{brl(i.lineTotalCents)}</span>
            </div>
          ))}
          <div className="resumo-linha resumo-divisa"><span>Subtotal</span><span className="preco">{brl(order.subtotalCents)}</span></div>
          <div className="resumo-linha"><span>Frete{order.shipping?.service ? ` (${order.shipping.service})` : ''}</span><span className="preco">{brl(order.shippingCents)}</span></div>
          {order.discountCents > 0 && <div className="resumo-linha"><span>Desconto</span><span className="preco">−{brl(order.discountCents)}</span></div>}
          <div className="resumo-linha resumo-total"><strong>Total</strong><strong className="preco">{brl(order.totalCents)}</strong></div>
          {order.payment?.card && <p className="muted resumo-nota">Cartão {order.payment.card.brand} final {order.payment.card.last4} · {order.payment.installments}x</p>}
          <a href={whatsappUrl(`Olá! Tenho uma dúvida sobre o pedido ${order.code}.`)} target="_blank" rel="noopener noreferrer" className="resumo-continuar">Dúvida sobre o pedido? Fale no WhatsApp</a>
        </aside>
      </div>
    </>
  );
}
