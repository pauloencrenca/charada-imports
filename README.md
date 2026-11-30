# Charada Imports — Etapa 1 (base do projeto)

Requisitos: **Node.js 26 LTS**, **MySQL 8**, VS Code. Todos os comandos são para **Windows PowerShell**, um por linha.

> Este ZIP não inclui `node_modules` nem arquivos `.env` preenchidos. As dependências serão instaladas no seu computador.

## 1. Conferir ferramentas

```powershell
node --version
npm --version
mysql --version
```

Se `mysql` não for reconhecido, use o caminho completo, por exemplo:

```powershell
& "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" --version
```

## 2. MySQL: criar os bancos e um usuário limitado

São dois bancos separados: `charada_dev` (desenvolvimento) e `charada_test` (testes automatizados). Crie também um usuário que só acessa esses dois bancos; não use `root` na aplicação.

Troque `SUA_SENHA_FORTE` por uma senha sua. Evite os caracteres `$` e `'` neste primeiro setup para facilitar o uso no PowerShell.

```powershell
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS charada_dev CHARACTER SET utf8mb4; CREATE DATABASE IF NOT EXISTS charada_test CHARACTER SET utf8mb4;"
mysql -u root -p -e "CREATE USER IF NOT EXISTS 'charada'@'localhost' IDENTIFIED BY 'SUA_SENHA_FORTE'; GRANT ALL PRIVILEGES ON charada_dev.* TO 'charada'@'localhost'; GRANT ALL PRIVILEGES ON charada_test.* TO 'charada'@'localhost'; FLUSH PRIVILEGES;"
mysql -u charada -p -e "SHOW DATABASES;"
```

## 3. Backend (terminal 1)

```powershell
cd backend
npm ci
Copy-Item .env.example .env.development
Copy-Item .env.test.example .env.test
```

Abra os dois arquivos e preencha `DB_USER=charada` e `DB_PASSWORD=` com a senha criada no passo 2. Confira também:
- `.env.development`: `APP_ENV=development` e `DB_NAME=charada_dev`.
- `.env.test`: `APP_ENV=test` e `DB_NAME=charada_test`.

Depois execute:

```powershell
npm run migrate
npm test
npm run dev
```

`npm ci` usa o `package-lock.json` versionado e instala versões reproduzíveis. O `package.json` e o lock do backend foram alinhados nesta revisão. Se o `npm ci` apontar divergência, pare e envie o erro completo; não apague o lock para contornar o problema.

## 4. Frontend (terminal 2)

Em outro terminal do VS Code, a partir da pasta raiz do projeto:

```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```

O primeiro `npm install` gera `frontend/package-lock.json`. Depois de gerar, mantenha esse arquivo no projeto e no Git. Nas instalações seguintes, use `npm ci` no frontend também.

## 5. Verificação

Com backend e frontend em execução, abra um terceiro terminal:

```powershell
curl.exe -i http://localhost:3001/api/health
curl.exe -i http://localhost:3001/api/health/ready
```

Abra `http://localhost:3000`. A página de diagnóstico deve mostrar API conectada e todas as migrações aplicadas (neste início, `1/1`).

## 6. Ambientes e segurança

- `npm test` usa `APP_ENV=test`, banco terminado em `_test` e MySQL local. A configuração recusa outro nome de banco para evitar atingir dados de desenvolvimento ou produção.
- `npm run migrate` exige `APP_ENV=development`; `migrate:test` exige `test`; `migrate:prod` exige `production`.
- O script de migração não cria bancos nem apaga tabelas.
- Não envie `.env.development`, `.env.test` ou `.env.local` ao Git. Os arquivos `.env.example` são modelos sem segredos.
- Produção não deve usar arquivo `.env` versionado: configure as variáveis diretamente na hospedagem.

| Ambiente | Banco | Configuração |
|---|---|---|
| Desenvolvimento | `charada_dev` | `backend/.env.development` |
| Testes | `charada_test` | `backend/.env.test` |
| Produção | definido na hospedagem | variáveis da plataforma |

## 7. Problemas comuns

- `Access denied`: usuário/senha do `.env` não conferem com o passo 2.
- `Unknown database`: faltou criar o banco no passo 2.
- `A porta 3001 já está em uso`: feche o outro processo ou altere `PORT` no `.env.development`.
- `npm ci` falha: envie o erro completo; não exclua `package-lock.json` sem entender a causa.

## 8. Limites desta etapa

Esta etapa entrega a estrutura inicial, conexão com MySQL, migração-base, endpoints de saúde e testes de fundação. Ela ainda não contém catálogo, checkout, painel administrativo, Mercado Pago ou Melhor Envio. Essas funcionalidades entram nas etapas seguintes, após a validação desta base.
