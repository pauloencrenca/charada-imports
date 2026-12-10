'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import ProductImage from '../../components/ProductImage';
import { readCart, writeCart, shopApi, toItems, sizeLabel, brl, cartCount, productImages, MAX_QTY } from '../../lib/shop';
import { FREE_SHIPPING_MIN_CENTS } from '../../lib/promocoes';

export default function Sacola() {
  const [cart, setCart] = useState(null); // null = lendo o navegador
  const [quote, setQuote] = useState(null);
  const [images, setImages] = useState({});
  const [error, setError] = useState(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => { setCart(readCart()); }, []);

  // Nome, preço e estoque sempre vêm da API, a cada abertura ou alteração.
  useEffect(() => {
    if (!cart?.length) return;
    let live = true;
    setQuote(null);
    shopApi('/cart/quote', { items: toItems(cart) })
      .then((q) => {
        if (!live) return;
        setQuote(q);
        setError(null);
        productImages(q.items.filter((l) => l.slug).map((l) => l.slug)).then((m) => live && setImages(m));
      })
      .catch((e) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [cart, retry]);

  const setQty = (variantId, quantity) => {
    const next = quantity < 1 ? cart.filter((i) => i.variantId !== variantId) : cart.map((i) => (i.variantId === variantId ? { ...i, quantity } : i));
    writeCart(next);
    setCart(next);
  };

  if (cart === null) return <h1 className="titulo-pagina">Sua sacola</h1>;
  if (cart.length === 0) {
    return (
      <div className="vazio">
        <h1 className="titulo-pagina">Sua sacola está vazia</h1>
        <Link href="/produtos" className="botao botao-sinal">Ver os tênis</Link>
      </div>
    );
  }

  const n = cartCount(cart);
  return (
    <>
      <h1 className="titulo-pagina">Sua sacola <span className="muted titulo-conta">({n} {n === 1 ? 'par' : 'pares'})</span></h1>
      <div className="compra">
        <div className="compra-principal">
          <ul className="itens-carrinho" aria-busy={!quote && !error}>
            {cart.map((item, idx) => {
              const line = quote?.items.find((l) => l.variantId === item.variantId);
              const name = line?.name ?? (line?.notFound ? 'Produto indisponível' : 'Carregando…');
              return (
                <li key={item.variantId} className="item-carrinho">
                  <div className="item-foto"><ProductImage image={line?.slug ? images[line.slug] : null} tint={idx} /></div>
                  <div className="item-info">
                    {line?.slug ? <Link href={`/produto/${line.slug}`} className="item-nome">{name}</Link> : <span className="item-nome">{name}</span>}
                    {line?.size != null && <span className="muted">Tamanho {sizeLabel(line.size)} · {brl(line.unitPriceCents)} cada</span>}
                    {line?.notFound && <span className="erro">Este tamanho não está mais à venda. Remova para continuar.</span>}
                    {line && !line.notFound && !line.available && <span className="erro">Não temos essa quantidade disponível. Diminua ou remova.</span>}
                    <button type="button" className="link-botao" onClick={() => setQty(item.variantId, 0)}>Remover</button>
                  </div>
                  <div className="quantidade" role="group" aria-label={`Quantidade de ${name}`}>
                    <button type="button" aria-label="Diminuir" onClick={() => setQty(item.variantId, item.quantity - 1)}>−</button>
                    <span aria-live="polite">{item.quantity}</span>
                    <button type="button" aria-label="Aumentar" disabled={item.quantity >= MAX_QTY} onClick={() => setQty(item.variantId, item.quantity + 1)}>+</button>
                  </div>
                  <strong className="item-preco preco">{line?.available ? brl(line.lineTotalCents) : '—'}</strong>
                </li>
              );
            })}
          </ul>
          <p className="nota-compra">O preço e a disponibilidade são conferidos de novo na hora de pagar. Até 5 pares por tamanho.</p>
        </div>

        <aside className="resumo">
          <h2 className="titulo-secao">Resumo</h2>
          {error ? (
            <div className="erro-caixa" role="alert">
              <p>{error}</p>
              <button type="button" className="botao botao-contorno" onClick={() => setRetry((r) => r + 1)}>Tentar de novo</button>
            </div>
          ) : (
            <>
              <div className="resumo-linha"><span>Subtotal</span><span className="preco">{quote ? brl(quote.subtotalCents) : '…'}</span></div>
              <p className="muted resumo-nota">O frete é calculado no próximo passo, pelo CEP de entrega.{quote && (quote.subtotalCents >= FREE_SHIPPING_MIN_CENTS ? ' Seu pedido tem frete grátis na opção mais barata.' : ` Faltam ${brl(FREE_SHIPPING_MIN_CENTS - quote.subtotalCents)} para o frete grátis.`)}</p>
              {quote && !quote.ok && <p className="erro" role="alert">Ajuste os itens marcados para continuar.</p>}
              {quote?.ok
                ? <Link href="/finalizar-compra" className="botao botao-sinal botao-largo">Finalizar compra</Link>
                : <button type="button" className="botao botao-sinal botao-largo" disabled>Finalizar compra</button>}
            </>
          )}
          <Link href="/produtos" className="resumo-continuar">Continuar comprando</Link>
        </aside>
      </div>
    </>
  );
}
