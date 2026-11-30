// Importe este arquivo PRIMEIRO em todo teste que toca no banco.
// Se alguém rodar os testes com o ambiente errado (ex.: apontando para charada_dev ou produção),
// o teste aborta antes de executar qualquer consulta.
import { env } from '../../src/config/env.js';

if (env.APP_ENV !== 'test' || !env.DB_NAME.endsWith('_test')) {
  throw new Error('Testes só rodam com APP_ENV=test e banco terminado em _test. Use "npm test".');
}
