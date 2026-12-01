'use client';
// Escolha do tamanho e da quantidade na página de produto. Só os tamanhos com estoque podem ser
// escolhidos; depois o par vai para a sacola. O WhatsApp fica só para dúvidas.
import { useState } from 'react';
import Link from 'next/link';
import { addToCart, sizeLabel, MAX_QTY } from '../lib/shop';
import { whatsappUrl } from '../lib/whatsapp';
import WhatsAppIcon from './WhatsAppIcon';

export default function SizePicker({ product }) {
  const { name, variants } = product;
  const [variant, setVariant] = useState(null);
  const [qty, setQty] = useState(1);
  const [result, setResult] = useState(null); // { ok, text }
  const available = variants.filter((v) => v.available);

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

  function adicionar() {
    const error = addToCart(variant.id, qty);
    setResult(error ? { ok: false, text: error } : { ok: true, text: `${qty} ${qty === 1 ? 'par adicionado' : 'pares adicionados'} à sacola.` });
  }

  return (
    <div className="pedido">
      <fieldset className="tamanhos-escolha">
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
                onChange={() => { setVariant(v); setResult(null); }}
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
          <button type="button" aria-label="Aumentar" disabled={qty >= MAX_QTY} onClick={() => setQty(qty + 1)}>+</button>
        </div>
      </div>
      <button type="button" className="botao botao-sinal botao-largo" disabled={!variant} onClick={adicionar}>
        {variant ? 'Adicionar à sacola' : 'Escolha um tamanho'}
      </button>
      {result && (
        <p className={result.ok ? 'pedido-ok' : 'erro'} role="status">
          {result.text} {result.ok && <Link href="/carrinho">Ver sacola e finalizar →</Link>}
        </p>
      )}
    </div>
  );
}
