# Charada Imports — Etapa 1 (base do projeto)

Requisitos: **Node.js 26 LTS**, **MySQL 8**, VS Code. Todos os comandos são para **Windows PowerShell**, um por linha.

## 1. Conferir ferramentas
    node --version
    npm --version
    mysql --version
Se `mysql` não for reconhecido, use o caminho completo, por exemplo:
`& "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" --version`

## 2. MySQL: criar os bancos e um usuário limitado
São dois bancos separados: `charada_dev` (desenvolvimento) e `charada_test` (testes automatizados).
Crie também um usuário que só enxerga esses dois bancos (mais seguro que usar o `root` no projeto).
Troque `SUA_SENHA_FORTE` (evite os caracteres `$` e `'`):

    mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS charada_dev CHARACTER SET utf8mb4; CREATE DATABASE IF NOT EXISTS charada_test CHARACTER SET utf8mb4;"
    mysql -u root -p -e "CREATE USER IF NOT EXISTS 'charada'@'localhost' IDENTIFIED BY 'SUA_SENHA_FORTE'; GRANT ALL PRIVILEGES ON charada_dev.* TO 'charada'@'localhost'; GRANT ALL PRIVILEGES ON charada_test.* TO 'charada'@'localhost'; FLUSH PRIVILEGES;"
Conferir:

    mysql -u charada -p -e "SHOW DATABASES;"

## 3. Backend (terminal 1)
    cd backend
    npm install
    Copy-Item .env.example .env.development
    Copy-Item .env.test.example .env.test
Edite os dois arquivos (`code .env.development`, `code .env.test`): `DB_USER=charada` e `DB_PASSWORD=` a senha do passo 2.
O `.env.test` deve usar `DB_NAME=charada_test` e o `.env.development`, `DB_NAME=charada_dev`.

    npm run migrate
    npm test
    npm run dev

## 4. Frontend (terminal 2)
    cd frontend
    npm install
    Copy-Item .env.example .env.local
    npm run dev

## Atalho: tudo com um comando (na raiz do projeto)
    npm run dev
Instala as dependências que faltarem e sobe API (3001) e site (3000) juntos, com `[backend]`/`[frontend]` no início de cada linha.
Precisa do `backend/.env.development` (passo 3) e do MySQL ligado; sem eles o site abre, mas sem produtos. Ctrl+C encerra os dois.

## 5. Verificação
    curl.exe -i http://localhost:3001/api/health
    curl.exe -i http://localhost:3001/api/health/ready
Abra http://localhost:3000/status (API "conectada" e migrações aplicadas). A loja fica em http://localhost:3000.

## Dependências e versões reproduzíveis
O `package.json` declara as dependências. O primeiro `npm install` gera o `package-lock.json`, que **fixa a versão exata**
de cada pacote. **Faça commit dos dois `package-lock.json`.** Depois disso, use `npm ci` (instala exatamente o que está no lock
e falha se houver divergência) em outro computador, na CI e na hospedagem. O `.npmrc` (`save-exact=true`) faz novos pacotes
serem gravados com versão exata. Atualizar versões é uma decisão consciente: `npm update` e depois rodar os testes.

## Segurança dos ambientes
- `npm test` só roda com `APP_ENV=test`, banco terminado em `_test` e MySQL local; qualquer outra combinação aborta.
- `npm run migrate` só roda com `APP_ENV=development`; `migrate:test` só com `test`; `migrate:prod` só com `production`
  (cada script declara `--expect=` e recusa se o ambiente carregado for outro).
- O script de migração não cria bancos nem apaga nada.
- Produção não usa arquivo `.env`: as variáveis ficam na hospedagem (veja `.env.example` para a lista).

| Ambiente | Banco | Configuração |
|---|---|---|
| Desenvolvimento | charada_dev | `backend/.env.development` |
| Testes | charada_test | `backend/.env.test` |
| Produção | definido na hospedagem | variáveis de ambiente da plataforma |

## Problemas comuns
- `Access denied`: usuário/senha do `.env` não conferem com o passo 2.
- `O banco "..." não existe`: faltou o passo 2.
- `A porta 3001 já está em uso`: feche o outro processo ou mude `PORT`.

---

# Etapa 2 · Parte 2.1 — Fundação do catálogo

Novas migrações: `002_catalogo.sql` e `003_home_banners.sql` (a 001 não muda).
Depois de atualizar os arquivos, o `/api/health/ready` do `charada_dev` responde **503** até você aplicar as migrações:

    cd backend
    npm run migrate
    npm test

## Convenções do catálogo
- **Disponibilidade** de um tamanho: `estoque - reservado > 0` (coluna `available_qty` no banco e `isAvailable()` no código).
- **Reserva/baixa de estoque** (etapas futuras) sempre dentro de `withTransaction` (`src/utils/transaction.js`).
- **Slug** é único para sempre: produtos excluídos logicamente continuam ocupando o slug. Gerado por `generateUniqueSlug`.
- **Imagens** (Cloudinary): `public_id`, `url` e **texto alternativo obrigatório**; sem foto, a API indica imagem substituta.
- **Dados de demonstração** são marcados com `is_demo = 1` (e prefixo `[DEMO]` no nome); nunca se misturam com produtos reais.
- O script de seed (Parte 2.2) só roda em `development`, banco `*_dev`, MySQL local e com `--confirm=<banco>`.

## Segurança dos testes de banco (revisão da Parte 2.1)
- `tests/helpers/require-test-env.js` exige `APP_ENV=test`, `DB_NAME` exatamente `charada_test`, MySQL local e
  confere `SELECT DATABASE()` numa conexão real. Qualquer divergência (inclusive `nexus` ou `charada_dev`) aborta
  o arquivo antes de executar qualquer teste.
- Testes que escrevem (`schema.catalog`, `transaction.db`) conferem também o banco do pool com `assertPoolIsTestDatabase`.
- A limpeza remove só os registros criados pelo próprio teste (por id e prefixo único); não há `TRUNCATE` nem `DELETE` sem `WHERE`.
- O seed (Parte 2.2) obtém conexão apenas por `openGuardedSeedConnection`, que confere variáveis, argumentos e
  `SELECT DATABASE()` antes de qualquer escrita.

---

# Etapa 2 · Parte 2.2 — Dados de demonstração (seed)

Com as migrações aplicadas no `charada_dev`:

    cd backend
    npm run seed:demo -- --confirm=charada_dev

- Insere marcas, categorias, produtos (com tamanhos/estoque) e banners, todos com `is_demo = 1` e prefixo `[DEMO]`.
- **Idempotente**: só insere o que falta; rodar de novo não duplica nem altera nada. Não apaga nem atualiza registros.
- Se um nome/slug/SKU de demonstração já existir como dado **real**, o seed aborta e desfaz tudo (transação).
- Dois seeds ao mesmo tempo não rodam: o segundo é recusado (lock `charada_demo_seed` do MySQL).
- Recusa sem conectar fora de `development`, com banco que não termine em `_dev`, MySQL remoto ou sem `--confirm`;
  depois de conectar, recusa se `SELECT DATABASE()` não bater com `DB_NAME`.
- Banners e produtos de demonstração não têm imagem: o site usa a imagem substituta.

---

# Etapa 3 — Vitrine (frontend)

Páginas: `/` (banners, categorias, destaques, novidades), `/produtos`, `/categoria/[slug]`, `/busca?q=`,
`/produto/[slug]`, `/status` (saúde da API, fora do Google). Ordenação e paginação pela URL (`?ordem=menor-preco&pagina=2`).

- A API ganhou `GET /api/catalog/banners` (ativos e dentro das datas; `[DEMO]` oculto em produção).
- Os dados do catálogo ficam em cache por 60 s no Next.js.
- **SEO**: título e descrição por página, URL canônica, Open Graph, dados estruturados de produto (schema.org),
  `/sitemap.xml` e `/robots.txt`. A busca nunca é indexada.
- **Indexação desligada por padrão**: o site só libera o Google com `ALLOW_INDEXING=true` (variável da hospedagem
  de produção). Sem ela, `robots.txt` bloqueia tudo e as páginas saem com `noindex`.
- Sem carrinho ainda: a página de produto mostra tamanhos e disponibilidade, e o botão de compra fica desativado.

---

# Etapa 4 — Painel de gestão (`/admin`)

Nova migração: `004_admin_sessions.sql` (sessões de login). Aplique com `npm run migrate` e `npm run migrate:test`.

## Criar a conta de admin
    cd backend
    npm run admin:create -- --email=voce@exemplo.com
A senha (mínimo 10 caracteres) é pedida no terminal, sem aparecer na tela. Rodar de novo com o mesmo e-mail
**troca a senha**, desbloqueia todos os IPs e encerra as sessões abertas. Em produção: `npm run admin:create:prod -- --email=...`.

Depois abra http://localhost:3000/admin.

## O que o painel faz
- **Produtos**: lista com busca, cadastro, edição de dados, **preço e promoção** (com datas) e status (rascunho / à venda / inativo).
- **Tamanhos e estoque**: adiciona tamanho, ajusta a quantidade (com motivo opcional) e ativa/desativa. O estoque nunca fica abaixo do que está reservado.
- **Fotos (Cloudinary)**: envio de várias fotos de uma vez (até 20), direto do navegador com assinatura feita pela API. Sem texto alternativo digitado, cada foto recebe o nome do produto (editável depois). Ordem e remoção.
- **Marcas e categorias**: cadastro simples (necessário antes do primeiro produto).
- **Auditoria**: toda alteração grava em `audit_logs` quem fez, quando, de qual IP e o que mudou (de → para). Fica no histórico do produto e em `/admin/auditoria`.

## Cloudinary
No `backend/.env.development` (e nas variáveis da hospedagem em produção), preencha `CLOUDINARY_CLOUD_NAME`,
`CLOUDINARY_API_KEY` e `CLOUDINARY_API_SECRET` (painel do Cloudinary > Settings > API Keys). Sem elas o painel funciona,
mas o envio de fotos responde que está indisponível. A API só aceita fotos da conta e da pasta da loja (`CLOUDINARY_FOLDER`).

## Segurança do login
- Senha com scrypt; sessão em cookie `httpOnly`, `SameSite=Strict` (e `Secure` em produção), válida por 8 horas. O banco guarda só o hash do token; sair apaga a sessão na hora.
- 5 senhas erradas na mesma conta bloqueiam **só o IP que errou** por 15 minutos (você continua entrando de outra rede); o login também tem limite de 20 tentativas por IP a cada 15 minutos.
- Escritas no painel só aceitam JSON (proteção contra formulários de outros sites).

---

# Etapa 5 — Carrinho, checkout e pagamento (API)

Nova migração: `005_pedidos.sql` (clientes, pedidos, itens, pagamentos, avisos de pagamento e histórico de status).
Variáveis novas no `.env.development` e no `.env.test` (copie do `.env.example`; vazias = recurso desligado):
`PUBLIC_API_URL`, `MP_ACCESS_TOKEN`, `MP_PUBLIC_KEY`, `MP_WEBHOOK_SECRET`, `MELHOR_ENVIO_TOKEN`,
`MELHOR_ENVIO_SANDBOX`, `MELHOR_ENVIO_USER_AGENT`. Em produção todas são obrigatórias e o Melhor Envio não pode estar em sandbox.

    cd backend
    npm run migrate
    npm test

Configure o CEP de origem (e, se quiser, o máximo de parcelas sem juros; padrão 3):

    mysql -u charada -p charada_dev -e "INSERT INTO store_settings (setting_key, setting_value) VALUES ('origin_cep','01001000'), ('card_max_installments','3') ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);"

## Rotas
| Método | Rota | Para quê |
|---|---|---|
| GET | `/api/checkout/config` | chave pública do Mercado Pago e máximo de parcelas |
| POST | `/api/cart/quote` | recalcula o carrinho `{items:[{variantId, quantity}]}`: preço atual e disponibilidade |
| POST | `/api/shipping/quote` | opções de frete para `{cep, items}` |
| POST | `/api/checkout` | cria o pedido, reserva o estoque e cria o pagamento (Pix ou cartão tokenizado) |
| GET | `/api/orders/:code` | acompanha o pedido pelo código (sem dados pessoais) |
| POST | `/api/payments/webhook/mercadopago` | aviso do Mercado Pago (assinatura conferida) |

## Regras
- O navegador guarda só `{variantId, quantity}`; preço e frete são sempre recalculados pela API.
- Estoque: pedido criado reserva (`reserved_qty`); pagamento aprovado baixa (`stock_qty`); recusado ou vencido devolve a reserva.
  Prazo de pagamento: 30 min no Pix, 15 min no cartão (cartão em análise antifraude segue reservado até o provedor decidir).
- A cada minuto o servidor libera reservas vencidas, conferindo antes no Mercado Pago se o pagamento não foi aprovado.
- O número do cartão nunca chega à API: o navegador gera um token com o SDK do Mercado Pago.
- `idempotencyKey` (UUID gerado pelo navegador por tentativa de compra) evita pedido duplicado por clique duplo.
- Nos testes, Mercado Pago e Melhor Envio são substituídos por versões falsas: nenhuma API externa é chamada.
- No painel do Mercado Pago, cadastre o webhook em `PUBLIC_API_URL/api/payments/webhook/mercadopago` (evento "Pagamentos")
  e copie a assinatura secreta para `MP_WEBHOOK_SECRET`.

## Importar fotos por pasta
Organize uma subpasta por produto, com o **slug do produto** como nome, e as fotos dentro:

    C:\Fotos\produtos\
      nike-air-max-plus-tn-preto-dourado\
        1.jpg
        2.jpg

Depois, com as chaves do Cloudinary no `.env.development`:

    cd backend
    npm run photos:import -- --dir="C:\Fotos\produtos" --admin=voce@exemplo.com

- Aceita `.jpg`, `.jpeg`, `.png` e `.webp` (até 10 MB); a ordem das fotos segue o nome do arquivo (2 vem antes de 10).
- O texto alternativo de cada foto é o nome do produto (dá para ajustar depois no painel).
- Cada foto entra na auditoria como no painel, em nome do admin informado em `--admin`.
- **Pode rodar de novo**: fotos que já estão no produto são puladas. Pastas sem produto com aquele slug são ignoradas e listadas no final.
- Em produção: `npm run photos:import:prod -- --dir=... --admin=...`.

---

# Estrutura do projeto (padrão de camadas)

## Backend (`backend/src`)
Uma requisição sempre percorre: **controller → app → domain → repository (banco) / externalProxy (APIs de fora)**.

| Pasta | O que tem | Exemplo |
|---|---|---|
| `controller/` | Rotas HTTP (GET, POST...). Valida a entrada com os schemas e chama a camada app. Nada de SQL aqui. | `checkout.controller.js` |
| `controller/schemas/` | Validação da entrada (zod): CEP, CPF/CNPJ, celular, número... | `checkout.schemas.js` |
| `app/` | Regras de negócio (casos de uso): fechar pedido, reservar estoque, aplicar pagamento. | `checkout.app.js` |
| `domain/` | Regras puras, sem banco nem internet: `validacaoCpfCnpj`, CEP, código do pedido. | `documento.domain.js` |
| `domain/repository/` | **Todo o SQL** (SELECT, INSERT, UPDATE, DELETE). Um arquivo por assunto. | `checkout.repository.js` |
| `domain/externalProxy/` | Chamadas a serviços de fora: Mercado Pago, Melhor Envio, Cloudinary, ViaCEP. | `viaCep.proxy.js` |
| `config/`, `middlewares/`, `utils/` | Banco, variáveis de ambiente, erros e utilitários gerais. | |

Novo recurso? Crie um arquivo em cada camada que ele usar, seguindo os nomes acima.

## Banco de dados (`database/`)
| Pasta | Tipo | Como roda |
|---|---|---|
| `ddl/` | **DDL**: `CREATE`, `ALTER`. Numeradas (`007_...sql`) e nunca editadas depois de aplicadas. `DROP`/`TRUNCATE`/`DELETE`/`UPDATE`/`RENAME`/`REPLACE` são bloqueados (veja abaixo). | `npm run migrate` (automático, uma vez cada, com backup antes) |
| `dml/` | **DML** de manutenção: `INSERT`/`UPDATE`/`DELETE` que rodam uma vez quando precisar (configurações, limpeza, remover demo). | à mão: `mysql -u charada -p charada_dev < database/dml/001_configuracoes_loja.sql` |
| `procedures/` | **Objetos**: functions e procedures (`fn_validacao_cpf_cnpj`, `sp_pedido_consultar`, `sp_store_setting_salvar`, `sp_admin_sessoes_limpar`). | `npm run db:procedures` (dentro de `backend`) |

O MySQL 8 só deixa um usuário comum criar FUNCTION se você liberar uma vez, como root:

    mysql -u root -p -e "SET GLOBAL log_bin_trust_function_creators = 1;"

Exemplos: `SELECT fn_validacao_cpf_cnpj('12.ABC.345/01DE-35');` → `CNPJ` · `CALL sp_pedido_consultar('CH-7K2Q9MXA');`

## Backup, verificação e recuperação
Comandos (dentro de `backend`; os `:prod` usam as variáveis de produção já carregadas):

    npm run backup          # SÓ LEITURA: grava backups/<banco>-<data>-manual.sql com todos os dados
    npm run db:check        # SÓ LEITURA: contagens + órfãos, duplicidades, preços e estoque (código 1 se houver problema)

Proteções do `npm run migrate` (também roda sozinho no `npm run dev` da raiz):
- confere no servidor (`SELECT DATABASE()`) que está no banco de `DB_NAME`;
- recusa migração pendente com `DROP`, `TRUNCATE`, `DELETE`, `UPDATE`, `RENAME` ou `REPLACE` (comentários e `ON DELETE` não contam).
  Para aplicar uma assim, confira o arquivo e autorize **só ele**: `npm run migrate -- --allow-destructive=008_exemplo.sql`;
- fora dos testes, grava `backups/<banco>-<data>-antes-da-migracao.sql` antes de aplicar; se o backup falhar, nada é aplicado.

O MySQL não desfaz `CREATE`/`ALTER` se um arquivo falhar no meio: o backup é o ponto de volta.
A pasta `backups/` fica fora do Git (tem dados de clientes): copie os arquivos para outro lugar (pendrive, nuvem) de vez em quando.

Recuperar (só com o banco atual guardado e decisão tomada; **nunca por cima do banco em uso**):
1. `npm run backup` do banco atual, mesmo que esteja com problema.
2. Crie um banco novo e vazio (ex.: `charada_restaurado`) e dê permissão ao usuário `charada` (seção 2).
3. Aponte `DB_NAME` para ele e rode `npm run migrate` (cria as tabelas).
4. `mysql -u charada -p charada_restaurado < ..ackups<arquivo>.sql` e depois `npm run db:check`.
5. Conferiu? Só então troque o `DB_NAME` da aplicação para o banco restaurado.

Os scripts de `database/dml/` alteram dados: rode `npm run backup` antes de cada um.

## Validações da compra (site e API com a mesma regra)
- **CEP de entrega**: 8 números; a loja confere no ViaCEP se o CEP existe (`GET /api/cep/:cep`) e preenche rua, bairro, cidade e UF.
- **CPF ou CNPJ** (`validacaoCpfCnpj`): até 11 caracteres é CPF e **só aceita números**; 14 caracteres é CNPJ, que pode ter **letras e números** (CNPJ alfanumérico da Receita). Dígitos verificadores conferidos.
- **Celular (opcional)**: se preenchido, só números, com DDD (10 ou 11 dígitos).
- **Número do endereço**: só números (aceita uma letra no fim, ex. `12A`, ou `S/N`).
- Migração `006_cpf_cnpj.sql`: a coluna do documento do cliente passa a caber CNPJ (14).

## Frontend: Bootstrap
O Bootstrap 5 é carregado **numa camada CSS** (`@import ... layer(bootstrap)` no topo de `app/globals.css`): qualquer regra da loja
vence a dele, então o visual continua o mesmo. Use as classes do Bootstrap para o que faltar (`is-invalid`, `invalid-feedback`,
`form-text`, `spinner-border`, utilitários...). O formulário de compra já usa os estados de validação dele.

# Pedidos no painel (`/admin/pedidos`)
Sem migração nova. O painel abre nos pedidos **pagos a enviar**. Em cada pedido:
- **Marcar como enviado**: exige o código de rastreio, que aparece para o cliente na página do pedido.
- **Marcar como entregue** e **Corrigir rastreio** (pedido já enviado).
- **Cancelar**: só pedido que ainda aguarda pagamento; devolve os pares reservados ao estoque.
  Pedido pago se devolve pelo reembolso no Mercado Pago (o aviso muda o status para "Reembolsado").
Toda mudança entra no histórico do pedido e na auditoria (`order.status`).

| Método | Rota | Para quê |
|---|---|---|
| GET | `/api/admin/orders?status=&q=&page=` | lista (busca por código, nome ou e-mail) e contagem por status |
| GET | `/api/admin/orders/:id` | pedido completo: cliente, endereço, itens, pagamentos e histórico |
| PATCH | `/api/admin/orders/:id/status` | `{status: 'shipped'\|'delivered'\|'canceled', trackingCode?, note?}` |

# Produção: checklist de publicação

Relatório completo da auditoria (segurança, SEO, banco): veja o PR "Auditoria de produção".

## Variáveis obrigatórias da API em produção
A API **não inicia** se faltar alguma destas (`APP_ENV=production`):
`PUBLIC_API_URL` e `SITE_URL` em **https://**, `MP_ACCESS_TOKEN`, `MP_PUBLIC_KEY`, `MP_WEBHOOK_SECRET`,
`MELHOR_ENVIO_TOKEN`, `MELHOR_ENVIO_USER_AGENT`, `MELHOR_ENVIO_SANDBOX=false` e `TRUST_PROXY` ≥ 1.

## TRUST_PROXY (IP real do cliente)
O navegador chama a API passando pelo Next.js (`/api/*`), e o Next.js **não** acrescenta o IP do cliente no
`X-Forwarded-For`: ele só repassa o que recebeu. Por isso:
- O site (Next.js) **precisa** ficar atrás do proxy da hospedagem (Vercel, Render, Railway ou um nginx), que grava o IP real.
  Nunca exponha `next start` direto na internet: o IP poderia ser falsificado e o bloqueio de login do painel, contornado.
- Na API use `TRUST_PROXY=1` nesse cenário. Com `0`, todos os clientes teriam o mesmo IP (o do site) e o limite de
  requisições e o bloqueio do login valeriam para a loja inteira.

## Site (frontend)
- `SITE_URL=https://seu-dominio` e `ALLOW_INDEXING=true` só no ambiente de produção (antes disso a loja fica fora do Google).
- `API_URL` é lido no **build** (rewrite `/api`): configure antes de rodar `npm run build`.

## Chaves com o mínimo de permissão
- Mercado Pago: credenciais de **produção** só na hospedagem; em teste, as de teste. Cadastre o webhook (evento *Pagamentos*)
  em `https://SUA-API/api/payments/webhook/mercadopago` e copie a "assinatura secreta" para `MP_WEBHOOK_SECRET`.
- Melhor Envio: gere o token só com o escopo `shipping-calculate` (a loja só cota frete).
- Banco: usuário próprio da loja (não o administrador do provedor), com acesso só ao banco da loja.

## Antes de abrir
1. Trocar as senhas que já apareceram em conversas ou prints (banco, Cloudinary, admin do painel) e usar senha forte no admin.
2. Rodar `npm test` no backend e `npm run build` no frontend.
3. Monitor de disponibilidade (ex.: UptimeRobot) em `https://SUA-API/api/health/ready` e na home do site.
4. Testar uma compra real de valor baixo com Pix e estornar pelo painel do Mercado Pago.
