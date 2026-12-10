'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { readCart, writeCart, shopApi, toItems, sizeLabel, brl } from '../../lib/shop';
import { PIX_DISCOUNT_PERCENT, pixDiscountCents } from '../../lib/promocoes';
import { validarCompra, mascaraCep, mascaraDocumento, mascaraCelular, mascaraNumero } from '../../lib/validacao';

const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
const EMPTY = { name: '', email: '', cpf: '', phone: '', recipientName: '', cep: '', street: '', number: '', complement: '', district: '', city: '', uf: '' };
const MASCARAS = { cep: mascaraCep, cpf: mascaraDocumento, phone: mascaraCelular, number: mascaraNumero };
const CARD_ERROR = 'Não foi possível carregar o pagamento com cartão. Use o Pix ou tente de novo mais tarde.';

function loadMercadoPago() {
  if (window.MercadoPago) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://sdk.mercadopago.com/js/v2';
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

// A loja envia só pelos Correios: se a cotação trouxer Correios, mostramos só eles.
const onlyCorreios = (opts) => (opts.some((o) => /correios/i.test(o.carrier)) ? opts.filter((o) => /correios/i.test(o.carrier)) : opts);

function errorText(err) {
  if (Array.isArray(err)) return 'Confira os dados do cartão.'; // erros de validação do SDK do Mercado Pago
  if (err?.code === 'items_unavailable') return 'Alguns itens da sacola não estão mais disponíveis. Volte à sacola para ajustar.';
  const first = err?.details?.find?.((d) => d.message);
  return first ? `${err.message}: ${first.message}` : (err?.message ?? 'Não foi possível concluir. Tente de novo.');
}

export default function FinalizarCompra() {
  const router = useRouter();
  const [cart, setCart] = useState(null);
  const [quote, setQuote] = useState(null);
  const [quoteError, setQuoteError] = useState(null);
  const [config, setConfig] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [shipping, setShipping] = useState({ status: 'idle', options: [], error: null });
  const [shippingId, setShippingId] = useState('');
  const [method, setMethod] = useState('pix');
  const [cardError, setCardError] = useState(null);
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);
  const [touched, setTouched] = useState({}); // erro só aparece depois que o cliente sai do campo (ou tenta enviar)
  const [cepStatus, setCepStatus] = useState('idle'); // idle | loading | ok | notfound
  const cardForm = useRef(null);
  const busy = useRef(false); // trava clique duplo antes de o estado atualizar

  // A sacola é cotada de novo ao abrir esta página: preço e estoque da API, não do navegador.
  useEffect(() => {
    const c = readCart();
    setCart(c);
    if (!c.length) return;
    shopApi('/cart/quote', { items: toItems(c) }).then(setQuote).catch((e) => setQuoteError(e.message));
    shopApi('/checkout/config').then(setConfig).catch(() => setConfig({ mercadoPagoPublicKey: null, maxInstallments: 1 }));
  }, []);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: (MASCARAS[field] ?? String)(e.target.value) }));
  const cep = form.cep.replace(/\D/g, '');
  const errors = validarCompra(form);
  if (cepStatus === 'notfound') errors.cep = 'CEP não encontrado. Confira os números.';
  const showError = (field) => (touched[field] ? errors[field] : null);
  // Props de cada campo: máscara, aviso ao sair do campo e o estado de erro do Bootstrap (is-invalid).
  const field = (name) => ({
    value: form[name], onChange: set(name), onBlur: () => setTouched((t) => ({ ...t, [name]: true })),
    className: showError(name) ? 'is-invalid' : undefined, 'aria-invalid': showError(name) ? true : undefined,
    'aria-describedby': showError(name) ? `erro-${name}` : undefined,
  });
  const feedback = (name) => showError(name) && <span id={`erro-${name}`} className="invalid-feedback">{errors[name]}</span>;

  // CEP completo: a loja confere se o CEP existe (e preenche o endereço vazio); só então calcula o frete.
  useEffect(() => {
    setShippingId('');
    setCepStatus('idle');
    if (cep.length !== 8 || !cart?.length) { setShipping({ status: 'idle', options: [], error: null }); return; }
    let live = true;
    setCepStatus('loading');
    setShipping({ status: 'loading', options: [], error: null });
    shopApi(`/cep/${cep}`).then((a) => {
      if (!live) return true;
      setCepStatus('ok');
      setForm((f) => ({ ...f, street: f.street || a.street, district: f.district || a.district, city: f.city || a.city, uf: f.uf || a.uf }));
      return true;
    }, (e) => {
      if (!live) return false;
      if (e.status === 404 || e.status === 400) {
        setCepStatus('notfound');
        setTouched((t) => ({ ...t, cep: true }));
        setShipping({ status: 'idle', options: [], error: null });
        return false;
      }
      setCepStatus('ok'); // consulta fora do ar: o cliente digita o endereço e o frete confere o CEP
      return true;
    }).then((ok) => ok && live && shopApi('/shipping/quote', { cep, items: toItems(cart) }))
      .then((res) => {
        if (!res) return;
        if (!live) return;
        const opts = onlyCorreios(res.options);
        setShipping({ status: 'ok', options: opts, error: opts.length ? null : 'Não há opção de envio para este CEP.' });
        if (opts.length === 1) setShippingId(opts[0].id);
      })
      .catch((e) => live && setShipping({ status: 'error', options: [], error: `Não foi possível calcular o frete. ${e.message}` }));
    return () => { live = false; };
  }, [cep, cart]);

  const freight = shipping.options.find((o) => o.id === shippingId);
  const totalCents = quote && freight ? quote.subtotalCents + freight.priceCents : null; // cartão: sem desconto
  const pixDiscount = method === 'pix' && quote ? pixDiscountCents(quote.subtotalCents) : 0;
  const publicKey = config?.mercadoPagoPublicKey;
  const maxInstallments = config?.maxInstallments ?? 1;

  // Campos do cartão do Mercado Pago: número, validade e CVV ficam em iframes do Mercado Pago
  // e nunca passam pela loja. Remonta quando o total muda (as parcelas dependem do valor).
  useEffect(() => {
    if (method !== 'card' || !publicKey || !totalCents) return;
    let live = true;
    let cf;
    setCardError(null);
    loadMercadoPago().then(() => {
      if (!live) return;
      const mp = new window.MercadoPago(publicKey, { locale: 'pt-BR' });
      cf = mp.cardForm({
        amount: (totalCents / 100).toFixed(2),
        iframe: true,
        form: {
          id: 'form-cartao',
          cardNumber: { id: 'mp-numero', placeholder: '0000 0000 0000 0000' },
          expirationDate: { id: 'mp-validade', placeholder: 'MM/AA' },
          securityCode: { id: 'mp-cvv', placeholder: 'CVV' },
          cardholderName: { id: 'mp-nome', placeholder: 'Como no cartão' },
          identificationType: { id: 'mp-doc-tipo' },
          identificationNumber: { id: 'mp-doc-numero', placeholder: 'CPF do titular' },
          issuer: { id: 'mp-emissor' },
          installments: { id: 'mp-parcelas' },
        },
        callbacks: {
          onFormMounted: (err) => err && setCardError(CARD_ERROR),
          // Mostra só as parcelas que a loja aceita (a API confere de novo).
          onInstallmentsReceived: () => setTimeout(() => {
            const sel = document.getElementById('mp-parcelas');
            [...(sel?.options ?? [])].forEach((o) => { if (Number(o.value) > maxInstallments) o.remove(); });
          }),
        },
      });
      cardForm.current = cf;
    }).catch(() => live && setCardError(CARD_ERROR));
    return () => { live = false; cf?.unmount?.(); cardForm.current = null; };
  }, [method, publicKey, totalCents, maxInstallments]);

  async function submit(e) {
    e.preventDefault();
    if (busy.current) return;
    const invalid = Object.keys(errors);
    if (invalid.length) {
      setTouched(Object.fromEntries(Object.keys(EMPTY).map((k) => [k, true])));
      document.querySelector(`[name="${invalid[0]}"]`)?.focus();
      return setError('Confira os campos marcados em vermelho.');
    }
    if (!freight) return setError('Calcule o frete e escolha a forma de envio.');
    busy.current = true;
    setSending(true);
    setError(null);
    try {
      let payment = { method: 'pix' };
      if (method === 'card') {
        if (!cardForm.current) throw new Error('O pagamento com cartão ainda está carregando.');
        await cardForm.current.createCardToken();
        const d = cardForm.current.getCardFormData();
        payment = { method: 'card', token: d.token, paymentMethodId: d.paymentMethodId, issuerId: d.issuerId || undefined, installments: Number(d.installments) };
      }
      const order = await shopApi('/checkout', {
        idempotencyKey: crypto.randomUUID(), // uma chave por tentativa; o botão fica travado enquanto envia
        items: toItems(cart),
        customer: { name: form.name.trim(), email: form.email.trim(), cpf: form.cpf, phone: form.phone || undefined },
        address: {
          recipientName: form.recipientName || form.name, cep, street: form.street, number: form.number,
          complement: form.complement || undefined, district: form.district, city: form.city, uf: form.uf,
        },
        shippingServiceId: shippingId,
        payment,
      });
      if (!order?.code) throw new Error('Não foi possível confirmar o pedido. Tente de novo.');
      if (order.status === 'canceled') throw new Error('O pagamento foi recusado. Confira os dados, tente outro cartão ou pague com Pix.');
      writeCart([]); // só depois de o servidor devolver um pedido válido
      router.push(`/pedido/${order.code}`);
    } catch (err) {
      setError(errorText(err)); // a sacola continua como estava
      busy.current = false;
      setSending(false);
    }
  }

  if (cart === null) return <h1 className="titulo-pagina">Finalizar compra</h1>;
  if (cart.length === 0) {
    return (
      <div className="vazio">
        <h1 className="titulo-pagina">Sua sacola está vazia</h1>
        <Link href="/produtos" className="botao botao-sinal">Ver os tênis</Link>
      </div>
    );
  }

  const cardUnavailable = config && !publicKey;
  const blocked = sending || !quote?.ok || !freight || (method === 'card' && (cardUnavailable || !!cardError));
  return (
    <div className="finalizar">
      <h1 className="titulo-pagina">Finalizar compra</h1>
      <form id="form-dados" onSubmit={submit} className="etapas" noValidate>
        <section className="etapa" aria-labelledby="e1">
          <h2 id="e1"><span className="etapa-num">1</span>Seu pedido</h2>
          {quoteError && <p className="erro" role="alert">{quoteError}</p>}
          {cart.map((i) => {
            const line = quote?.items.find((l) => l.variantId === i.variantId);
            return (
              <div key={i.variantId} className="resumo-linha">
                <span>{line?.name ?? '…'}<br /><span className="muted">Tam. {line ? sizeLabel(line.size) : '…'} · {i.quantity} {i.quantity === 1 ? 'par' : 'pares'}</span>
                  {line && !line.available && <><br /><span className="erro">Indisponível</span></>}</span>
                <span className="preco">{line?.available ? brl(line.lineTotalCents) : '—'}</span>
              </div>
            );
          })}
          <div className="resumo-linha resumo-divisa"><span>Subtotal</span><span className="preco">{quote ? brl(quote.subtotalCents) : '…'}</span></div>
          {quote && !quote.ok && <Link href="/carrinho" className="erro">Alguns itens mudaram. Ajuste a sacola para continuar.</Link>}
          <Link href="/carrinho" className="resumo-continuar">Alterar sacola</Link>
        </section>

        <section className="etapa" aria-labelledby="e2">
          <h2 id="e2"><span className="etapa-num">2</span>Frete</h2>
          <label className="campo campo-cep">CEP de entrega<input name="cep" required inputMode="numeric" autoComplete="postal-code" placeholder="00000-000" maxLength={9} {...field('cep')} />{feedback('cep')}
            {cepStatus === 'loading' && <span className="form-text" role="status"><span className="spinner-border spinner-border-sm" aria-hidden="true" /> Conferindo o CEP…</span>}</label>
          <fieldset className="envios">
            <legend>Forma de envio</legend>
            {shipping.status === 'idle' && <p className="muted">Digite o CEP para ver as opções.</p>}
            {shipping.status === 'loading' && <p className="muted" role="status"><span className="spinner-border spinner-border-sm" aria-hidden="true" /> Calculando o frete…</p>}
            {shipping.error && <p className="erro" role="alert">{shipping.error}</p>}
            {shipping.options.map((o) => (
              <label key={o.id} className="envio">
                <input type="radio" name="frete" required value={o.id} checked={shippingId === o.id} onChange={() => setShippingId(o.id)} />
                <span>{[o.carrier, o.service].filter(Boolean).join(' ')}{o.days ? ` · até ${o.days} dias úteis` : ''}</span>
                <strong className="preco">{o.priceCents === 0 ? 'Grátis' : brl(o.priceCents)}</strong>
              </label>
            ))}
          </fieldset>
        </section>

        <section className="etapa" aria-labelledby="e3">
          <h2 id="e3"><span className="etapa-num">3</span>Seus dados e endereço</h2>
          <div className="campos">
            <label className="campo">Nome completo<input name="name" required autoComplete="name" {...field('name')} />{feedback('name')}</label>
            <label className="campo">E-mail<input name="email" required type="email" autoComplete="email" {...field('email')} />{feedback('email')}</label>
            <label className="campo">CPF ou CNPJ<input name="cpf" required autoComplete="off" autoCapitalize="characters" placeholder="000.000.000-00" maxLength={18} {...field('cpf')} />{feedback('cpf')}</label>
            <label className="campo">Celular (opcional)<input name="phone" type="tel" inputMode="numeric" autoComplete="tel" placeholder="(11) 90000-0000" maxLength={15} {...field('phone')} />{feedback('phone')}</label>
            <label className="campo campo-largo">Nome de quem recebe<input autoComplete="shipping name" placeholder={form.name || 'Se ficar vazio, usamos o seu nome'} value={form.recipientName} onChange={set('recipientName')} /></label>
            <label className="campo">Rua<input name="street" required autoComplete="address-line1" {...field('street')} />{feedback('street')}</label>
            <label className="campo">Número<input name="number" required inputMode="numeric" placeholder="123 ou S/N" maxLength={7} {...field('number')} />{feedback('number')}</label>
            <label className="campo">Complemento (opcional)<input placeholder="Apto, bloco" value={form.complement} onChange={set('complement')} /></label>
            <label className="campo">Bairro<input name="district" required {...field('district')} />{feedback('district')}</label>
            <label className="campo">Cidade<input name="city" required autoComplete="address-level2" {...field('city')} />{feedback('city')}</label>
            <label className="campo">UF
              <select name="uf" required {...field('uf')}>
                <option value="">Selecione</option>
                {UFS.map((uf) => <option key={uf}>{uf}</option>)}
              </select>{feedback('uf')}
            </label>
          </div>
          <p className="muted">O CEP é o mesmo do passo 2.</p>
        </section>
      </form>

      <section className="etapa" aria-labelledby="e4">
        <h2 id="e4"><span className="etapa-num">4</span>Pagamento</h2>
        <div className="metodos" role="group" aria-label="Forma de pagamento">
          <button type="button" className="metodo" aria-pressed={method === 'pix'} onClick={() => setMethod('pix')}>Pix ({PIX_DISCOUNT_PERCENT}% off)</button>
          <button type="button" className="metodo" aria-pressed={method === 'card'} onClick={() => setMethod('card')} disabled={cardUnavailable}>Cartão de crédito</button>
        </div>
        {cardUnavailable && <p className="muted">Pagamento com cartão ainda não configurado na loja (falta a chave pública do Mercado Pago, <code>MP_PUBLIC_KEY</code>). Use o Pix.</p>}
        {method === 'pix' && (
          <p className="caixa-info">Ao confirmar, mostramos o QR Code e o código Pix copia e cola. Os itens ficam reservados por <strong>30 minutos</strong>. O pedido só é confirmado quando o Mercado Pago avisar que o pagamento caiu.</p>
        )}
        {method === 'card' && !totalCents && <p className="muted">Calcule o frete para ver as parcelas do cartão.</p>}
        {method === 'card' && totalCents && (
          <form id="form-cartao" className="campos" onSubmit={(e) => e.preventDefault()}>
            <div className="campo campo-largo"><span id="r-numero">Número do cartão</span><div id="mp-numero" className="mp-campo" aria-labelledby="r-numero" /></div>
            <div className="campo"><span id="r-validade">Validade</span><div id="mp-validade" className="mp-campo" aria-labelledby="r-validade" /></div>
            <div className="campo"><span id="r-cvv">CVV</span><div id="mp-cvv" className="mp-campo" aria-labelledby="r-cvv" /></div>
            <label className="campo campo-largo">Nome impresso no cartão<input id="mp-nome" /></label>
            <label className="campo">Documento do titular<select id="mp-doc-tipo" /></label>
            <label className="campo">Número do documento<input id="mp-doc-numero" inputMode="numeric" /></label>
            <label className="campo">Banco emissor<select id="mp-emissor" /></label>
            <label className="campo">Parcelas<select id="mp-parcelas" /></label>
            {cardError && <p className="erro campo-largo" role="alert">{cardError}</p>}
            <p className="muted campo-largo">Os dados do cartão vão direto para o Mercado Pago. A loja nunca recebe o número nem o CVV.</p>
          </form>
        )}
      </section>

      <section className="etapa" aria-labelledby="e5">
        <h2 id="e5"><span className="etapa-num">5</span>Revisão</h2>
        <div className="resumo-linha"><span>Subtotal</span><span className="preco">{quote ? brl(quote.subtotalCents) : '…'}</span></div>
        <div className="resumo-linha"><span>Frete{freight ? ` (${[freight.carrier, freight.service].filter(Boolean).join(' ')})` : ''}</span><span className="preco">{freight ? (freight.priceCents === 0 ? 'Grátis' : brl(freight.priceCents)) : 'a calcular'}</span></div>
        {pixDiscount > 0 && <div className="resumo-linha"><span>Desconto Pix ({PIX_DISCOUNT_PERCENT}%)</span><span className="preco">−{brl(pixDiscount)}</span></div>}
        <div className="resumo-linha resumo-total"><strong>Total</strong><strong className="preco">{totalCents ? brl(totalCents - pixDiscount) : '—'}</strong></div>
        <p className="muted resumo-nota">O valor final é conferido pela loja ao enviar o pedido.</p>
        {error && <p className="erro" role="alert">{error}</p>}
        <button type="submit" form="form-dados" className="botao botao-sinal botao-largo" disabled={blocked} aria-busy={sending}>
          {sending ? 'Enviando pedido…' : method === 'pix' ? 'Gerar Pix e finalizar' : 'Pagar com cartão'}
        </button>
      </section>
    </div>
  );
}
