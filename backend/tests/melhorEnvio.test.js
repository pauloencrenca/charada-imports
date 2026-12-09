import test from 'node:test';
import assert from 'node:assert/strict';
import { env } from '../src/config/env.js';
import { quoteShipping } from '../src/domain/externalProxy/melhorEnvio.proxy.js';

const args = { fromCep: '01001000', toCep: '01310100', quantity: 1, insuranceCents: 10000 };

test('frete: resposta fora do formato do Melhor Envio vira 502 (não 500) e só opções válidas passam', async (t) => {
  env.MELHOR_ENVIO_TOKEN = 'tok';
  t.after(() => { env.MELHOR_ENVIO_TOKEN = ''; });
  const answers = [
    new Response('<html>erro</html>', { status: 200 }),
    new Response(JSON.stringify({ message: 'Unauthenticated' }), { status: 200 }),
    new Response(JSON.stringify([
      { id: 2, name: 'SEDEX', price: '30.10', delivery_time: 2, company: { name: 'Correios' } },
      { id: 1, name: 'PAC', price: '20.50', delivery_time: 6, company: { name: 'Correios' } },
      { id: 3, name: 'Jadlog', error: 'Serviço indisponível' },
    ])),
  ];
  t.mock.method(globalThis, 'fetch', async () => answers.shift());
  await assert.rejects(quoteShipping(args), (e) => e.status === 502);
  await assert.rejects(quoteShipping(args), (e) => e.status === 502);
  assert.deepEqual(await quoteShipping(args), [
    { id: '1', carrier: 'Correios', service: 'PAC', priceCents: 2050, days: 6 },
    { id: '2', carrier: 'Correios', service: 'SEDEX', priceCents: 3010, days: 2 },
  ]);
});
