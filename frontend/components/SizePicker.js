'use client';
// Escolha do tamanho e da quantidade na página de produto. Só os tamanhos com estoque podem ser
// escolhidos; depois o par vai para a sacola. O WhatsApp fica só para dúvidas.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { cartWith, readCart, writeCart, shopApi, toItems, sizeLabel, brl, MAX_QTY } from '../lib/shop';
import { whatsappUrl } from '../lib/whatsapp';
import WhatsAppIcon from './WhatsAppIcon';

export default function SizePicker({ product }) {
  const { name, variants, priceCents } = product;
  const [variant, setVariant] = useState(null);
  const [qty, setQty] = useState(1);
  const [result, setResult] = useState(null); // { ok, text }
  const [adding, setAdding] = useState(false);
  const [inCart, setInCart] = useState(0); // pares deste tamanho já na sacola
  const available = variants.filter((v) => v.available);
  const mainButton = useRef(null);
  const sizes = useRef(null);
  const [showBar, setShowBar] = useState(false);

  // Barra fixa no celular: aparece quando o botão principal sai da tela.
  useEffect(() => {
    if (!mainButton.current) return;
    const io = new IntersectionObserver(([e]) => setShowBar(!e.isIntersecting));
    io.observe(mainButton.current);
    return () => io.disconnect();
  }, []);

  if (available.length === 0) {
    return (
      <div className="pedido">
        {variants.length > 0 && (
          <ul className="tamanhos" aria-label="Tamanhos (todos indisponíveis)">
            {variants.map((v) => <li key={v.id} className="indisponivel">{sizeLabel(v.size)}</li>)}
          </ul>
        )}
        <p className="pedido-aviso">Este modelo está indisponível no momento.</p>
        <a href={whatsappUrl(`Olá, Charada! O ${name} está indisponível no site. Vai ter reposição?`)} target="_blank" rel="noopener noreferrer" className="botao botao-contorno botao-largo">
          <WhatsAppIcon /> Perguntar sobre reposição
        </a>
      </div>
    );
  }

  const maxQty = MAX_QTY - inCart;

  function escolher(v) {
    const n = readCart().find((i) => i.variantId === v.id)?.quantity ?? 0;
    setVariant(v);
    setInCart(n);
    setQty((q) => Math.max(1, Math.min(q, MAX_QTY - n)));
    setResult(null);
  }

  // Confere estoque e preço na API antes de gravar; se algo falhar, a sacola fica como estava.
  async function adicionar() {
    const { items, error } = cartWith(variant.id, qty);
    if (error) return setResult({ ok: false, text: error });
    setAdding(true);
    setResult(null);
    try {
      const quote = await shopApi('/cart/quote', { items: toItems(items) });
      const line = quote.items.find((l) => l.variantId === variant.id);
      if (!line?.available) {
        setResult({ ok: false, text: 'Não temos essa quantidade disponível neste tamanho. Tente uma quantidade menor.' });
      } else {
        writeCart(items);
        setInCart((n) => n + qty);
        setQty(1);
        setResult({ ok: true, text: `${qty} ${qty === 1 ? 'par adicionado' : 'pares adicionados'} à sacola (tamanho ${sizeLabel(variant.size)}).` });
      }
    } catch (e) {
      setResult({ ok: false, text: e.message });
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="pedido">
      <fieldset className="tamanhos-escolha" ref={sizes}>
        <legend className="rotulo">{variant ? `Tamanho escolhido: ${sizeLabel(variant.size)}` : 'Escolha seu tamanho'}</legend>
        <div className="tamanhos">
          {variants.map((v) => (
            <label key={v.id} className={v.available ? 'tamanho' : 'tamanho indisponivel'}>
              <input
                type="radio"
                name="tamanho"
                value={v.id}
                disabled={!v.available}
                checked={variant?.id === v.id}
                onChange={() => escolher(v)}
                aria-label={`Tamanho ${sizeLabel(v.size)}${v.available ? '' : ', indisponível'}`}
              />
              <span aria-hidden="true">{sizeLabel(v.size)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="linha-quantidade">
        <span className="rotulo" id="rotulo-qtd">Quantidade</span>
        <div className="quantidade" role="group" aria-labelledby="rotulo-qtd">
          <button type="button" aria-label="Diminuir" disabled={qty <= 1} onClick={() => setQty(qty - 1)}>−</button>
          <span aria-live="polite">{qty}</span>
          <button type="button" aria-label="Aumentar" disabled={qty >= maxQty} onClick={() => setQty(qty + 1)}>+</button>
        </div>
      </div>
      {variant && maxQty < 1 && <p className="pedido-aviso">Você já tem {MAX_QTY} pares deste tamanho na sacola, o máximo por tamanho.</p>}
      <button ref={mainButton} type="button" className={`botao botao-sinal botao-largo${adding ? ' carregando' : ''}`} disabled={!variant || adding || maxQty < 1} aria-busy={adding} onClick={adicionar}>
        {adding ? 'Adicionando…' : variant ? 'Adicionar à sacola' : 'Escolha um tamanho'}
      </button>
      <div className={`barra-compra${showBar ? ' visivel' : ''}`} aria-hidden={!showBar}>
        <p className="barra-compra-preco">
          <strong>{brl(priceCents)}</strong>
          <span>{variant ? `Tam. ${sizeLabel(variant.size)} · ${qty} ${qty === 1 ? 'par' : 'pares'}` : 'Escolha o tamanho'}</span>
        </p>
        {variant && maxQty >= 1 ? (
          <button type="button" className="botao botao-sinal" tabIndex={showBar ? 0 : -1} disabled={adding} onClick={adicionar}>{adding ? 'Adicionando…' : 'Adicionar à sacola'}</button>
        ) : (
          <button type="button" className="botao botao-sinal" tabIndex={showBar ? 0 : -1} onClick={() => { sizes.current?.scrollIntoView({ block: 'center' }); sizes.current?.querySelector('input:not(:disabled)')?.focus({ preventScroll: true }); }}>Escolher tamanho</button>
        )}
      </div>
      {/* Região sempre presente: leitores de tela anunciam a mensagem quando ela muda; ela não some sozinha. */}
      <div aria-live="polite" role="status">
        {result && (
          <p key={result.text} className={`aviso-sacola ${result.ok ? 'pedido-ok' : 'erro'}`}>
            {result.text} {result.ok && <Link href="/carrinho">Ver sacola e finalizar →</Link>}
          </p>
        )}
      </div>
    </div>
  );
}
