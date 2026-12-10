// Lê e VALIDA as variáveis de ambiente. Se algo estiver errado, o servidor nem inicia
// (melhor falhar logo do que rodar com configuração errada).
// Em desenvolvimento/teste os valores vêm do arquivo .env.* (flag --env-file do Node).
// Em produção vêm das variáveis configuradas na hospedagem: não existe arquivo .env no servidor.
import { readFileSync } from 'node:fs';
import { z } from 'zod';

const schema = z.object({
  APP_ENV: z.enum(['development', 'test', 'production']),
  PORT: z.coerce.number().int().min(0).max(65535).default(3001), // 0 = porta livre aleatória (usado em testes)
  DB_HOST: z.string().min(1),
  DB_PORT: z.coerce.number().int().default(5432),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string(),
  DB_NAME: z.string().regex(/^[A-Za-z0-9_]+$/, 'use só letras, números e _'),
  DB_SSL_CA: z.string().optional(), // caminho do certificado (ca.pem) do banco na nuvem; sem ele = sem SSL (banco local)
  SITE_URL: z.string().min(1),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  // Pagamento (Mercado Pago) e frete (Melhor Envio). Vazios em dev/teste = recurso desligado;
  // em produção são obrigatórios (ver abaixo).
  PUBLIC_API_URL: z.string().optional().default(''), // endereço público da API, para o aviso (webhook) do pagamento
  MP_ACCESS_TOKEN: z.string().optional().default(''),
  MP_PUBLIC_KEY: z.string().optional().default(''),
  MP_WEBHOOK_SECRET: z.string().optional().default(''),
  MELHOR_ENVIO_TOKEN: z.string().optional().default(''),
  MELHOR_ENVIO_SANDBOX: z.enum(['true', 'false']).default('true').transform((v) => v === 'true'),
  MELHOR_ENVIO_USER_AGENT: z.string().optional().default(''), // exigido pelo Melhor Envio: "Nome da loja (email de contato)"
  // Cloudinary (fotos dos produtos). Opcional: sem as três chaves o painel funciona, mas não envia fotos.
  CLOUDINARY_CLOUD_NAME: z.string().regex(/^[A-Za-z0-9_-]+$/).optional(),
  CLOUDINARY_API_KEY: z.string().min(1).optional(),
  CLOUDINARY_API_SECRET: z.string().min(1).optional(),
  CLOUDINARY_FOLDER: z.string().regex(/^[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*$/).default('charada/produtos'),
});

const result = schema.safeParse(process.env);
if (!result.success) {
  console.error('Configuração inválida (confira seu arquivo .env):');
  for (const issue of result.error.issues) console.error(`- ${issue.path.join('.')}: ${issue.message}`);
  process.exit(1);
}

export const env = result.data;

// Bancos na nuvem (ex.: Aiven) exigem conexão criptografada, validada com o certificado do provedor.
// shortcut: lê o ca.pem de um arquivo; se a hospedagem de produção não aceitar arquivos, aceitar o conteúdo do PEM na variável.
export const dbSsl = env.DB_SSL_CA ? { ca: readFileSync(env.DB_SSL_CA, 'utf8') } : undefined;

// Travas de segurança contra misturar ambientes (evita apagar/alterar dados reais por engano)
if (env.APP_ENV === 'test' && !env.DB_NAME.endsWith('_test')) {
  console.error('Em APP_ENV=test o DB_NAME deve terminar em _test.');
  process.exit(1);
}
if (env.APP_ENV === 'test' && !['localhost', '127.0.0.1', '::1'].includes(env.DB_HOST)) {
  console.error('Em APP_ENV=test o banco deve ser local (DB_HOST=localhost ou 127.0.0.1).');
  process.exit(1);
}
if (env.APP_ENV === 'production' && /(_test|_dev)$/.test(env.DB_NAME)) {
  console.error('Em produção o DB_NAME não pode terminar em _test ou _dev.');
  process.exit(1);
}
if (env.APP_ENV === 'production') {
  const missing = ['PUBLIC_API_URL', 'MP_ACCESS_TOKEN', 'MP_PUBLIC_KEY', 'MP_WEBHOOK_SECRET', 'MELHOR_ENVIO_TOKEN', 'MELHOR_ENVIO_USER_AGENT']
    .filter((k) => !env[k]);
  if (missing.length > 0 || env.MELHOR_ENVIO_SANDBOX) {
    console.error(`Em produção configure: ${missing.join(', ') || 'MELHOR_ENVIO_SANDBOX=false'}.`);
    process.exit(1);
  }
  // HTTPS obrigatório: cookies "secure" só funcionam em https e o Mercado Pago exige https no aviso de pagamento.
  const notHttps = ['SITE_URL', 'PUBLIC_API_URL'].filter((k) => !/^https:\/\/[^/]+/.test(env[k]));
  if (notHttps.length > 0) {
    console.error(`Em produção ${notHttps.join(' e ')} deve começar com https://.`);
    process.exit(1);
  }
  // O navegador chega na API passando pelo Next.js (rewrite /api), então sempre há ao menos 1 proxy na frente.
  // Com TRUST_PROXY=0 todos os clientes teriam o IP do servidor do site: o limite de requisições e o bloqueio
  // do login do painel passariam a valer para a loja inteira (um atacante trancaria o admin para todos).
  if (env.TRUST_PROXY < 1) {
    console.error('Em produção configure TRUST_PROXY (1 + o número de proxies na frente do site; veja o README).');
    process.exit(1);
  }
}
