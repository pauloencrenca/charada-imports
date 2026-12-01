'use client';
// Escolha do tamanho na página de produto. Só os tamanhos com estoque podem ser escolhidos;
// o pedido segue pelo WhatsApp com produto e tamanho na mensagem.
import { useState } from 'react';
import { whatsappUrl } from '../lib/whatsapp';
import WhatsAppIcon from './WhatsAppIcon';

const label = (size) => String(size).replace('.', ',');

export default function SizePicker({ productName, variants }) {
  const [size, setSize] = useState(null);
  const available = variants.filter((v) => v.available);

  if (available.length === 0) {
    const msg = `Olá, Charada! Vi o ${productName} no site e ele está esgotado. Vai ter reposição?`;
    return (
      <div className="pedido">
        {variants.length > 0 && (
          <ul className="tamanhos" aria-label="Tamanhos (todos esgotados)">
            {variants.map((v) => <li key={v.size} className="indisponivel">{label(v.size)}</li>)}
          </ul>
        )}
        <p className="pedido-aviso">Este modelo está esgotado no site no momento.</p>
        <a href={whatsappUrl(msg)} target="_blank" rel="noopener noreferrer" className="botao botao-contorno botao-largo">
          <WhatsAppIcon /> Consultar reposição pelo WhatsApp
        </a>
      </div>
    );
  }

  const msg = size !== null
    ? `Olá, Charada! Quero o ${productName}, tamanho ${label(size)}. Ainda tem disponível? Como faço para finalizar a compra?`
    : null;

  return (
    <div className="pedido">
      <fieldset className="tamanhos-escolha">
        <legend className="rotulo">{size === null ? 'Escolha seu tamanho' : `Tamanho escolhido: ${label(size)}`}</legend>
        <div className="tamanhos">
          {variants.map((v) => (
            <label key={v.size} className={v.available ? 'tamanho' : 'tamanho indisponivel'}>
              <input
                type="radio"
                name="tamanho"
                value={v.size}
                disabled={!v.available}
                checked={size === v.size}
                onChange={() => setSize(v.size)}
              />
              <span>{label(v.size)}{!v.available && <span className="sr-only"> (esgotado)</span>}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {msg ? (
        <a href={whatsappUrl(msg)} target="_blank" rel="noopener noreferrer" className="botao botao-whats botao-largo">
          <WhatsAppIcon /> Consultar e comprar pelo WhatsApp
        </a>
      ) : (
        <p className="pedido-aviso">Escolha um tamanho disponível para pedir pelo WhatsApp.</p>
      )}
    </div>
  );
}
