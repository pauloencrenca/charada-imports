import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { verifyWebhookSignature, toPayment } from '../src/domain/externalProxy/mercadoPago.proxy.js';

const secret = 'segredo-de-teste';
const sign = (manifest) => createHmac('sha256', secret).update(manifest).digest('hex');

test('assinatura do aviso: válida só com o segredo, id, request-id e ts certos', () => {
  const v1 = sign('id:123;request-id:req-1;ts:1700000000;');
  const signature = `ts=1700000000,v1=${v1}`;
  assert.equal(verifyWebhookSignature({ signature, requestId: 'req-1', dataId: '123', secret }), true);
  assert.equal(verifyWebhookSignature({ signature, requestId: 'req-1', dataId: '124', secret }), false);
  assert.equal(verifyWebhookSignature({ signature, requestId: 'req-2', dataId: '123', secret }), false);
  assert.equal(verifyWebhookSignature({ signature, requestId: 'req-1', dataId: '123', secret: 'outro' }), false);
  assert.equal(verifyWebhookSignature({ signature: 'lixo', requestId: 'req-1', dataId: '123', secret }), false);
  assert.equal(verifyWebhookSignature({ signature, requestId: 'req-1', dataId: '123', secret: '' }), false); // sem segredo: recusa
});

test('toPayment converte valores em reais para centavos e extrai o Pix', () => {
  const p = toPayment({
    id: 99, status: 'pending', transaction_amount: 129.9, external_reference: 'CH-ABCDEFGH', payment_method_id: 'pix',
    point_of_interaction: { transaction_data: { qr_code: '000201...', qr_code_base64: 'iVBOR' } },
  });
  assert.equal(p.providerPaymentId, '99');
  assert.equal(p.amountCents, 12990);
  assert.equal(p.pixQrCode, '000201...');
  assert.equal(p.cardBrand, null);
});
