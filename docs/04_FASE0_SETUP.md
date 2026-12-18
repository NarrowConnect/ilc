# 04 — Fase 0: setup, deploy e operação

> Guia prático para colocar a fundação no ar em `ilc.narrowconnect.com.br`.
> Valores de segredos **nunca** entram neste repositório; aqui ficam só os nomes.

## 1. O que existe no código

| Pasta | Pacote | O que faz |
|---|---|---|
| `packages/shared` | `@nd/shared` | Dinheiro em centavos (`Đ`), regra do IR progressivo, validação de ambiente, catálogo de `settings` |
| `packages/db` | `@nd/db` | Drizzle + Postgres: `settings`, `feature_flags`, `audit_log` (somente inserção, travado por trigger), `system_status`; migrations e seed |
| `apps/api` | `@nd/api` | Fastify 5: helmet, CORS por lista, rate limit, erros `{code,message,details}`, `GET /api/health`; clientes R2, WAHA e Resend |
| `apps/worker` | `@nd/worker` | pg-boss: batimento a cada minuto e backup criptografado `pg_dump → R2` |
| `apps/web` | `@nd/web` | React + Vite PWA, tokens e componentes base (Card, Button, Pill, ProgressBar, Tabs, Sheet, Toast, ClassBadge) |

Tela da Fase 0 (vitrine do design system + estado do sistema): `docs/assets/fase0-web.png`.

## 2. Rodar localmente

```bash
nvm use               # Node 22
corepack enable       # pnpm 10
pnpm install
cp .env.example .env  # preencha DATABASE_URL e JWT_SECRET
pnpm -r build
pnpm db:migrate && pnpm db:seed
pnpm dev              # api :3000, web :5173 (proxy /api), worker
```

Testes de banco usam `TEST_DATABASE_URL` (um banco descartável; o teste apaga o schema):

```bash
TEST_DATABASE_URL=postgres://nd:nd@localhost:5432/nd_test pnpm test
```

## 3. Easypanel

> O passo a passo completo de deploy, o primeiro acesso e a operação estão em [`11_DEPLOY_EASYPANEL.md`](11_DEPLOY_EASYPANEL.md). Esta seção fica como referência das variáveis.

O projeto `gbptsaln` (já existente no Easypanel, com o serviço `ilc`) com estes serviços (nomes e passo a passo em [`11_DEPLOY_EASYPANEL.md`](11_DEPLOY_EASYPANEL.md)). Todos os apps usam **o mesmo repositório e o mesmo `Dockerfile`**, mudando só o **arquivo** (`Dockerfile`, `Dockerfile.api` ou `Dockerfile.worker`), porque o Easypanel não tem campo de alvo.

| Serviço | Tipo | Build | Porta | Domínio |
|---|---|---|---|---|
| `ilc-postgres` | Postgres 17 | — | 5432 (interno) | — |
| `ilc-api` | App (GitHub) | arquivo `Dockerfile.api` | 3000 | — (só interno) |
| `ilc-worker` | App (GitHub) | arquivo `Dockerfile.worker` | — | — |
| `ilc` | App (GitHub) | arquivo `Dockerfile` (web) | 80 | `ilc.narrowconnect.com.br` (HTTPS) |
| `waha` | já existente | — | — | — |

- O `web` (nginx) serve o PWA e repassa `/api/*` para o `api`. Assim não há CORS no navegador e só um domínio é exposto.
- **Build args:** em `api`, defina `APP_VERSION` (ex.: `2.0.0`) para aparecer no `/api/health`.
- **Deploy manual:** cada app aponta para a branch `main` **com Auto Deploy desligado**. Para publicar: faça o merge na `main` e clique em **Deploy** em cada serviço. Ordem recomendada: `api` → `worker` → `web` (a `api` aplica as migrations).
- **Migrations:** a `api` aplica as migrations e o seed (sem sobrescrever valores alterados) ao iniciar. Para desligar: `MIGRATE_ON_START=false`.
- **Healthcheck:** a imagem da `api` já traz `HEALTHCHECK` em `/api/health` (503 se o banco cair).
- Nomes internos no Easypanel seguem `<projeto>_<serviço>`. Exemplo: o host do Postgres é `gbptsaln_ilc-postgres`, e o da API é `gbptsaln_ilc-api`.

### 3.1 Variáveis por serviço

**api**

| Variável | Obrigatória | Observação |
|---|---|---|
| `DATABASE_URL` | sim | `postgres://usuario:senha@gbptsaln_ilc-postgres:5432/nacao` |
| `JWT_SECRET` | sim | `openssl rand -hex 32`; a API **não sobe** com menos de 32 caracteres |
| `PUBLIC_URL` | não | padrão `https://ilc.narrowconnect.com.br` |
| `CORS_ORIGINS` | sim* | `https://ilc.narrowconnect.com.br,https://localhost,capacitor://localhost` (as duas últimas para o APK) |
| `ADMIN_EMAILS` | Fase 1 | e-mails separados por vírgula |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Fase 1 | ver seção 4 |
| `REQUIRE_PHONE_OTP` | não | manter `false`: telefone é opcional (decisão de 17/12/2026) |
| `RATE_LIMIT_PER_MINUTE` | não | 120 por IP |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY`, `R2_SECRET`, `R2_BUCKET`, `R2_PUBLIC_URL` | sim | bucket `ilc`; `R2_PUBLIC_URL` se houver domínio público do bucket |
| `WAHA_URL`, `WAHA_API_KEY`, `WAHA_SESSION` | sim | sessão `default` |
| `RESEND_API_KEY`, `MAIL_FROM` | sim (a API não sobe em produção sem elas) | **chave nova** (a do app antigo será descartada); remetente com domínio verificado no Resend |

**worker**: `DATABASE_URL`, `TZ_GAME` (o job de renda garantida roda à 00:00 neste fuso), `BACKUP_ENABLED=true`, `BACKUP_CRON` (padrão `0 3 * * *`, horário de Brasília), `BACKUP_PASSPHRASE` (≥ 16 caracteres) e as variáveis `R2_*`.

**web**: `API_UPSTREAM=http://gbptsaln_ilc-api:3000`.

> Se faltar algo obrigatório, o serviço encerra na subida e lista o que falta no log. Isso é intencional e corrige a falha do app antigo, que tinha segredos padrão no código.

## 4. Google OAuth (para a Fase 1)

Crie um **cliente OAuth novo** (as credenciais do app antigo serão descartadas) em Google Cloud Console → Credenciais:

- **Origens JavaScript autorizadas:** `https://ilc.narrowconnect.com.br` e `http://localhost:5173`
- **URIs de redirecionamento:** nenhuma é necessária (o botão do Google entrega um *ID token* que a API valida).
- Cadastre o client ID em `GOOGLE_CLIENT_ID` da `api`; o app lê em `/api/v1/config` (sem rebuild).
- No APK o login Google fica desligado (o Google bloqueia login em WebView). Para ligar no futuro: cliente **Android** com pacote `com.ilc.cidadao` e o SHA-1 da keystore.
- Depois de configurar o novo, exclua o cliente antigo.

## 5. Teste de fumaça das integrações

Rode dentro do container da `api`, pelo terminal do Easypanel:

```bash
node dist/scripts/smoke.js --phone 55DDDNUMERO --email voce@dominio.com
```

Saída esperada: `✔ R2 upload WebP`, `✔ WAHA sessão: WORKING`, `✔ WAHA mensagem`, `✔ Resend e-mail`. Integrações sem variáveis são puladas.

## 6. Backup e restauração

- Diário, no horário de `BACKUP_CRON`. Fica em `r2://ilc/backups/AAAA/MM/nd-<data>.dump.enc`, com AES-256-GCM e chave derivada de `BACKUP_PASSPHRASE`.
- O último backup aparece em `system_status` (`worker.last_backup`).
- **Guarde a `BACKUP_PASSPHRASE` fora do servidor.** Sem ela, os backups não abrem.
- Configure no R2 uma regra de ciclo de vida (ex.: apagar `backups/` após 90 dias).

Para restaurar:

```bash
BACKUP_PASSPHRASE=... pnpm --filter @nd/worker exec tsx src/scripts-restore.ts nd-XXXX.dump.enc nd.dump
pg_restore --clean --no-owner -d "$DATABASE_URL" nd.dump
```

## 7. CI

`.github/workflows/ci.yml` roda em cada push: instalação, build, lint, prettier, typecheck e testes (com Postgres 17). Depois faz o build das três imagens Docker, sem publicar. O deploy é manual no Easypanel (seção 3). O workflow do APK volta na Fase 1, junto com o Capacitor.

## 8. Verificado nesta fase

- Todos os testes passam: 27, incluindo integração com Postgres. Também passam lint, typecheck e o build das imagens `api` e `web`.
- O `audit_log` recusa `UPDATE`, `DELETE` e `TRUNCATE`.
- A API recusa subir com `JWT_SECRET` curto. O worker recusa backup sem `BACKUP_PASSPHRASE`.
- Backup ida e volta: dump → criptografia → descriptografia → `pg_restore` com os 26 parâmetros intactos.
- O nginx do `web` sobe mesmo antes da API e repassa `/api`, com os cabeçalhos de segurança.
- As três imagens (`api`, `worker`, `web`) foram construídas no GitHub Actions.
- **Não verificado daqui:** R2, WAHA e Resend reais (rede bloqueada no ambiente de desenvolvimento). Valide com o teste de fumaça (seção 5) após o primeiro deploy.
