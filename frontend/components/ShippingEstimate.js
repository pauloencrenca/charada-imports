'use client';
// "Calcular frete e prazo" na página de produto: cota 1 par para o CEP (o valor final sai no checkout).
import { useState } from 'react';
import { shopApi, brl } from '../lib/shop';

export default function ShippingEstimate({ variantId }) {
  const [cep, setCep] = useState('');
  const [state, setState] = useState(null); // { loading } | { options } | { error }

  async function calcular(e) {
    e.preventDefault();
    const digits = cep.replace(/\D/g, '');
    if (digits.length !== 8) return setState({ error: 'Digite os 8 números do CEP.' });
    setState({ loading: true });
    try {
      const { options } = await shopApi('/shipping/quote', { cep: digits, items: [{ variantId, quantity: 1 }] });
      setState(options.length ? { options } : { error: 'Nenhuma opção de envio para este CEP.' });
    } catch (err) {
      setState({ error: err.message });
    }
  }

  return (
    <form className="frete" onSubmit={calcular} noValidate>
      <label htmlFor="frete-cep" className="frete-titulo">Calcular frete e prazo</label>
      <div className="frete-linha">
        <input id="frete-cep" inputMode="numeric" autoComplete="postal-code" placeholder="00000-000" maxLength={9}
          value={cep} onChange={(e) => setCep(e.target.value.replace(/\D/g, '').replace(/^(\d{5})(\d)/, '$1-$2'))} />
        <button type="submit" className={`botao botao-contorno${state?.loading ? ' carregando' : ''}`} disabled={state?.loading}>Calcular</button>
      </div>
      <a href="https://buscacepinter.correios.com.br/app/endereco/index.php" target="_blank" rel="noopener noreferrer" className="frete-ajuda">Não sei meu CEP</a>
      <div aria-live="polite">
        {state?.error && <p className="erro frete-msg">{state.error}</p>}
        {state?.options && (
          <ul className="frete-opcoes">
            {state.options.map((o) => (
              <li key={o.id}>
                <span>{[o.carrier, o.service].filter(Boolean).join(' ')}{o.days ? <span className="muted"> · até {o.days} dias úteis</span> : null}</span>
                <strong>{brl(o.priceCents)}</strong>
              </li>
            ))}
          </ul>
        )}
      </div>
    </form>
  );
}
