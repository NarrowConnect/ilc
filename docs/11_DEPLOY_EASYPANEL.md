# 11 — Guia de deploy no Easypanel

Passo a passo para colocar a Nação Digital no ar, do zero, e para publicar cada atualização. O deploy é **manual** (decisão do dono): nada publica sozinho.

> Este guia é a referência de operação. O detalhe das variáveis e das integrações também está em [`04_FASE0_SETUP.md`](04_FASE0_SETUP.md). **Nunca escreva valores de segredo em documento, commit ou chat**: cadastre-os só no Easypanel e, aqui, cite apenas o nome da variável.

## 1. Resumo em 12 passos

1. Reunir as contas e os dados da seção 2.
2. Abrir o projeto `gbptsaln` (onde já está o serviço `ilc`) no Easypanel (seção 4).
3. Criar o banco: um serviço **Postgres 17** novo (`ilc-postgres`) ou um banco novo num Postgres que já exista.
4. Criar o app **`ilc-api`** (arquivo `Dockerfile.api`) e cadastrar as variáveis.
5. Criar o app **`ilc-worker`** (arquivo `Dockerfile.worker`).
6. Converter o serviço **`ilc`** existente em **web** (arquivo `Dockerfile`), com o domínio e HTTPS.
7. Fazer o primeiro deploy, na ordem `ilc-api` → `ilc-worker` → `ilc`.
8. Conferir `/api/health` e rodar o teste de fumaça.
9. Entrar com um e-mail de `ADMIN_EMAILS` e carregar o bairro inicial do Mundo.
10. Conferir o painel de economia e o conteúdo dos mini jogos.
11. Conferir o primeiro backup.
12. Atualizar o APK se o domínio mudou (seção 9).

## 2. Antes de começar

| Item | O que precisa estar pronto |
| --- | --- |
| **Domínio** | O domínio novo, que **substitui** `ilc.narrowconnect.com.br`, com o DNS apontando para o servidor do Easypanel. Neste guia ele aparece como `<DOMINIO>`. |
| **Repositório** | O Easypanel precisa de acesso ao repositório `NarrowConnect/ilc` (GitHub). Publique sempre a partir da `main`. |
| **Cloudflare R2** | Bucket `ilc` e um token de API com leitura e escrita nele. Guarde: ID da conta, chave de acesso e segredo. |
| **Resend** | **Chave nova** (a do app antigo foi descartada) e o domínio do remetente verificado (SPF e DKIM). Em produção a API **não sobe** sem ela. |
| **WAHA** | O WAHA que você já tem: anote o endereço interno dele (veja a seção 4.5), a chave de API e o nome da sessão, que precisa estar conectada (`WORKING`). Só é necessário para quem cadastra telefone. |
| **Google OAuth** | Cliente OAuth **novo** (seção 4 do `04`). A origem autorizada é `https://<DOMINIO>`. |
| **Segredos gerados por você** | `JWT_SECRET` (`openssl rand -hex 32`), senha do Postgres e `BACKUP_PASSPHRASE` (16 caracteres ou mais). **Guarde a `BACKUP_PASSPHRASE` num cofre fora do servidor.** |

Sobre as integrações:

- **Resend** é obrigatório em produção: é por ele que sai o código de acesso de quem não tem telefone.
- **R2** é opcional para a API subir, mas sem ele não há foto de perfil. O **backup** exige R2.
- **WAHA** é opcional para a API subir, mas sem ele o código por WhatsApp não é enviado; use só e-mail até configurá-lo.
- **Google** é opcional: sem `GOOGLE_CLIENT_ID`, o botão do Google some e o acesso é só por código.

## 3. Como as peças se encaixam

```
Internet ──HTTPS──▶ Easypanel (proxy) ──▶ ilc  [web, nginx :80]
                                            ├─ serve o PWA (arquivos estáticos)
                                            └─ /api/*  ──▶ ilc-api (:3000) ──▶ ilc-postgres (:5432)
                                                              │
                            ilc-worker ───────────────────────┘ (mesmo banco; sem porta)
                                            ├─ /salas  ──▶ ilc-salas (:3100) ──▶ mesmo banco
                            ilc-api ──▶ WAHA (rede interna do Easypanel)
                            ilc-api/ilc-worker ──▶ R2 e Resend (internet)
```

- **Só o `ilc` (web) tem domínio.** A `ilc-api` e o Postgres ficam internos, sem porta publicada. O nginx do `ilc` repassa `/api/*` à `ilc-api`; por isso o navegador fala com um único domínio e não há CORS.
- O código é um só, com um Dockerfile por serviço: `Dockerfile.api`, `Dockerfile.worker` e `Dockerfile` (este constrói o web). O Easypanel não tem campo de alvo; o que escolhe o serviço é o campo **Arquivo** da tela **Fonte**.
- O endereço interno de um serviço é `<projeto>_<serviço>`. No projeto `gbptsaln`:

  | Serviço no Easypanel | Papel | Endereço interno |
  | --- | --- | --- |
  | `ilc` | web (nginx + PWA) | `gbptsaln_ilc` |
  | `ilc-api` | API | `gbptsaln_ilc-api` (porta 3000) |
  | `ilc-worker` | worker | `gbptsaln_ilc-worker` (sem porta) |
  | `ilc-salas` | salas do jogo dos espiões (opcional) | `gbptsaln_ilc-salas` (porta 3100) |
  | `ilc-postgres` | banco | `gbptsaln_ilc-postgres` (porta 5432) |
  | `waha` (projeto `geral`) | WhatsApp | `geral_waha` (porta 3000) |

  Confira cada endereço na tela do serviço no Easypanel antes de usá-lo: um erro de nome é a causa mais comum de falha na primeira subida.

## 4. Passo a passo

### 4.1 Projeto e Postgres

1. Use o projeto **`gbptsaln`**, onde já está o serviço `ilc`. Não crie outro projeto.
2. **Banco novo e vazio.** Não reaproveite o banco do app antigo: o schema é outro e as migrations não são feitas para conviver com as tabelas dele. Duas opções:
   - **Recomendada:** crie dentro do projeto um serviço **Postgres** (versão **17**, a mesma do cliente `pg_dump` do worker) chamado `ilc-postgres`, com o banco `nacao` e um usuário e senha fortes.
   - Se preferir usar um Postgres que já exista (por exemplo, o do projeto `geral`): crie nele um banco novo (`nacao`) e um usuário dedicado só para ele, e use o endereço interno desse Postgres no lugar de `gbptsaln_ilc-postgres`. O projeto `gbptsaln` não tem Postgres hoje.
3. Não publique porta nenhuma. A string de conexão interna será:

   ```
   DATABASE_URL = postgres://<usuario>:<senha>@gbptsaln_ilc-postgres:5432/nacao
   ```

4. Ligue o backup do próprio Easypanel para o volume do Postgres, se quiser uma segunda camada. Ele não substitui o backup criptografado do worker (seção 7).

### 4.2 App `ilc-api`

1. **Criar serviço → App.** Nome: **`ilc-api`**.
2. **Fonte:** GitHub, repositório `NarrowConnect/ilc`, branch `main`.
3. **Construção:** Dockerfile, **Caminho de Build** `/`, **Arquivo `Dockerfile.api`** (é este campo que escolhe o serviço).
4. **Build args:** `APP_VERSION` com a versão (ex.: `2.0.0`); ela aparece em `/api/health`.
5. **Ambiente:** cadastre as variáveis da seção 5 (aba **Environment**).
6. **Domínio:** nenhum. **Portas:** nenhuma publicada (a `3000` é interna).
7. **Auto Deploy:** **desligado**.
8. Clique em **Deploy**. Na subida a API valida o ambiente, aplica as migrations, grava as configurações padrão, registra a emissão inicial do BCD (Đ10.000.000, uma única vez) e carrega o banco inicial dos mini jogos se a tabela estiver vazia. O log mostra cada etapa.

A imagem já traz `HEALTHCHECK` em `/api/health` (responde `503` se o banco cair).

### 4.3 App `ilc-worker`

1. **Criar serviço → App.** Nome: **`ilc-worker`**. Mesma fonte, `main`, **Arquivo `Dockerfile.worker`**.
2. **Ambiente:** variáveis da seção 5 (`ilc-worker`).
3. Sem domínio e sem porta. **Auto Deploy desligado.**
4. Faça o deploy **depois** de a `ilc-api` ter subido uma vez (ela cria o schema que o worker usa).
5. O worker roda: renda garantida diária à 00:00 (fuso `TZ_GAME`), expiração de partidas abandonadas a cada 10 min, batimento a cada minuto e o backup.

### 4.4 App `ilc` (web): reaproveitando o serviço que já existe

O serviço **`ilc`** que já está no projeto vira o web. Isso **substitui o app antigo no mesmo serviço**: depois do deploy do passo 7, o app antigo sai do ar. Como o app antigo já foi desligado por decisão sua, o único cuidado é fazer este passo por último.

1. Abra o serviço `ilc` e anote o que ele tem hoje (domínios, portas e volumes) antes de mexer. Na tela **Fonte** ele já aponta para `NarrowConnect/ilc`, ramo `main`, Dockerfile: não precisa mudar nada ali.
2. **Construção:** Dockerfile, **Caminho de Build** `/`, **Arquivo `Dockerfile`** (já é o que está lá; sem alvo, o Docker constrói o último estágio, que é o web).
3. **Ambiente:** **apague todas as variáveis antigas** (guardam chaves e segredos do app antigo, que foram descartados) e cadastre só `API_UPSTREAM=http://gbptsaln_ilc-api:3000` (sem barra no fim e sem caminho).
4. **Volumes e montagens:** remova os do app antigo. O web não guarda nada em disco.
5. **Domínio:** `<DOMINIO>`, porta de destino **80** (confira se não ficou a porta do app antigo), **HTTPS ligado**. Se o `ilc` já tem o domínio que vai continuar valendo, mantenha-o. Se o domínio é novo, confira que o DNS já aponta para o servidor, senão o certificado não é emitido.
6. **Auto Deploy desligado.** Faça o deploy por último.

Se preferir não mexer no `ilc`, crie um serviço novo (`ilc-web`) com as mesmas configurações e, quando estiver conferido, mova o domínio para ele. Nesse caso o endereço interno é `gbptsaln_ilc-web`.

### 4.5 WAHA que você já tem (projeto `geral`)

Não é preciso criar outro WAHA. Ele está no projeto `geral`, serviço `waha`, e a `ilc-api` só precisa de três coisas dele:

| Variável | Valor |
| --- | --- |
| `WAHA_URL` | `http://geral_waha:3000`. É o destino que aparece na aba **Domínios** do serviço `waha`. Se a `ilc-api` não alcançar esse endereço (o teste de fumaça da seção 6 acusa), use o endereço público com HTTPS que a mesma aba lista. |
| `WAHA_API_KEY` | O valor de `WAHA_API_KEY` que está na aba **Ambiente** do serviço `waha`. Copie de lá direto para a `ilc-api`; não cole em chat, documento ou commit. |
| `WAHA_SESSION` | O nome da sessão conectada. Se você nunca criou outra, é `default`. |

- Como o WAHA está em outro projeto, o Easypanel pode ou não deixar os dois se enxergarem pelo nome interno. Teste primeiro com `http://geral_waha:3000`.
- O WAHA é compartilhado: as mensagens da Nação Digital saem pelo número da sessão que você indicar. Confirme que é o número que você quer que os cidadãos vejam.
- Deixe a `WAHA_API_KEY` só no Easypanel. Se ela foi enviada para fora dele (em print ou conversa), troque-a no `waha` e atualize aqui.

### 4.6 App `ilc-salas` (jogo dos espiões, opcional)

Sem este serviço, o app funciona normalmente e o jogo aparece como "Salas fechadas".

1. **Reimplante a `ilc-api` primeiro:** ela cria a tabela que as salas usam.
2. **Criar serviço → App.** Nome: **`ilc-salas`**. Mesma fonte, `main`, **Arquivo `Dockerfile.rooms`**.
3. **Ambiente:** só `DATABASE_URL`, igual à da `ilc-api`.
4. Sem domínio e sem porta publicada. **Auto Deploy desligado.**
5. **Uma réplica só.** As salas ficam na memória: com duas, pessoas com a mesma chave cairiam em lugares diferentes.
6. Faça o deploy. O log mostra `[salas] no ar na porta 3100`.
7. No `ilc` (web), crie `ROOMS_UPSTREAM=http://gbptsaln_ilc-salas:3100` e reimplante.
8. **Confira:** como administrador, abra **Jogos → Infiltrados → Criar sala**. Se aparecer "Não foi possível conectar", confira o `ROOMS_UPSTREAM`.

9. Para chamar outras pessoas sem conta: **Mais → Testes do jogo → Criar link de teste**.

Reimplantar a `ilc-salas` fecha as salas abertas.

**A sala não abre ("As salas estão com defeito").** O administrador vê o motivo na tela do jogo. Dá para conferir também no navegador, em `https://<DOMINIO>/salas/saude`:

| Resposta | O que significa | O que fazer |
| --- | --- | --- |
| `"status":"ok"` e `"db":true` | Está tudo ligado | Tente em outra rede. Se persistir, veja se o proxy do domínio aceita WebSocket |
| `"db":false` | As salas estão no ar, mas o banco é de outra versão | Reimplante a `ilc-api` e depois a `ilc-salas` |
| `502 Bad Gateway` | O site não alcança as salas | Confira `ROOMS_UPSTREAM` no `ilc` e reimplante o `ilc` |
| A página do app | O `ilc` está numa versão antiga | Reimplante o `ilc` |

**Erro `open Dockerfile.rooms: no such file or directory`:** a branch do serviço ainda não tem o arquivo. Atualize a `main` e refaça o deploy.

> O log de build do Easypanel mostra as variáveis do serviço, inclusive a senha do banco no `DATABASE_URL`. Cubra essa linha antes de mandar um print.

## 5. Variáveis de ambiente

Cadastre em cada serviço, na aba de ambiente. Se faltar algo obrigatório, o serviço **encerra na subida e lista o que falta no log**.

### `ilc-api`

| Variável | Obrigatória | Observação |
| --- | --- | --- |
| `DATABASE_URL` | sim | A string da seção 4.1 (host `gbptsaln_ilc-postgres`). |
| `JWT_SECRET` | sim | 32 caracteres ou mais. Trocar derruba todas as sessões. |
| `PUBLIC_URL` | **sim, na prática** | `https://<DOMINIO>`. O padrão do código ainda é o domínio antigo, então defina. |
| `CORS_ORIGINS` | sim | `https://<DOMINIO>,https://localhost,capacitor://localhost` (as duas últimas são do APK). |
| `ADMIN_EMAILS` | sim | E-mails dos administradores, separados por vírgula. Quem entra com um deles vira admin. |
| `TZ_GAME` | não | Padrão `America/Sao_Paulo`. Define o "dia" das recompensas e da renda. |
| `RESEND_API_KEY`, `MAIL_FROM` | sim (produção) | `MAIL_FROM` com o domínio verificado no Resend. |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY`, `R2_SECRET`, `R2_BUCKET` | recomendada | `R2_BUCKET=ilc`. Sem elas: sem foto de perfil. |
| `R2_PUBLIC_URL` | não | Só se o bucket tiver domínio público. |
| `WAHA_URL`, `WAHA_API_KEY`, `WAHA_SESSION` | recomendada | Veja a seção 4.5. |
| `WAHA_DEFAULT_CHAT_ID` | opcional | Grupo das convocações de eventos; termina em `@g.us` (doc 37). |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | não | Liga o login com Google na web. |
| `REQUIRE_PHONE_OTP` | não | Mantenha `false`: o telefone é opcional. |
| `RATE_LIMIT_PER_MINUTE` | não | Padrão 120 por IP. |
| `MIGRATE_ON_START` | não | `false` desliga as migrations automáticas. Mantenha o padrão. |

### `ilc-worker`

| Variável | Obrigatória | Observação |
| --- | --- | --- |
| `DATABASE_URL` | sim | A mesma da `ilc-api`. |
| `TZ_GAME` | não | **Igual à da `ilc-api`.** |
| `BACKUP_ENABLED` | recomendada | `true` em produção. Exige `BACKUP_PASSPHRASE` e as `R2_*`. |
| `BACKUP_PASSPHRASE` | com backup | 16 caracteres ou mais. Guarde fora do servidor. |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | opcional | Avisos no navegador e no iPhone (doc 36, seção 5). |
| `VAPID_SUBJECT` | opcional | Contato para o serviço de avisos. Padrão: o endereço do site. |
| `FIREBASE_SERVICE_ACCOUNT` | opcional | Avisos no APK: JSON da conta de serviço em base64 (doc 36, seção 5). |
| `BACKUP_CRON` | não | Padrão `0 3 * * *` (3h, horário de `TZ_GAME`). |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY`, `R2_SECRET`, `R2_BUCKET` | com backup | As mesmas da `ilc-api`. |

### `ilc` (web)

| Variável | Obrigatória | Observação |
| --- | --- | --- |
| `API_UPSTREAM` | sim | `http://gbptsaln_ilc-api:3000`. |
| `ROOMS_UPSTREAM` | com o jogo dos espiões | `http://gbptsaln_ilc-salas:3100`. |

### `ilc-salas`

| Variável | Obrigatória | Observação |
| --- | --- | --- |
| `DATABASE_URL` | sim | A mesma da `ilc-api`. |

O modelo completo, só com os nomes, está em `.env.example`.

## 6. Primeiro acesso e dados iniciais

Faça isto logo depois do primeiro deploy.

1. **Conferir a saúde.** No navegador ou com `curl`:

   ```bash
   curl -s https://<DOMINIO>/api/health
   ```

   Esperado: `"status":"ok"`, `"db":true`, `"worker":"ok"` (o worker leva até 1 min para aparecer) e a `version` que você definiu.

2. **Teste de fumaça das integrações.** No terminal do serviço `ilc-api` no Easypanel:

   ```bash
   node dist/scripts/smoke.js --phone 55DDDNUMERO --email voce@dominio.com
   ```

   Esperado: `✔ R2 upload WebP`, `✔ WAHA sessão: WORKING`, `✔ WAHA mensagem` e `✔ Resend e-mail`. Integrações sem variáveis são puladas.

3. **Entrar como admin.** Abra `https://<DOMINIO>`, informe um e-mail de `ADMIN_EMAILS` e use o código recebido por e-mail. Faça o cadastro de cidadão (18 anos ou mais). A conta abre com Đ500 e um terreno.

4. **Carregar o bairro inicial do Mundo.** Em **Mundo → ícone do martelo → Carregar bairro inicial**. Sem isso o mapa fica vazio, e os cidadãos não conseguem escolher um lote para o terreno. Quando os lotes acabarem, o admin cria novos pela mesma tela.

5. **Mini jogos.** O banco inicial (42 perguntas e 22 processos) já foi carregado na subida. Em **Jogos → ícone de ajustes** confira que o Quiz e o Despacho aparecem como ativos; o botão **Banco inicial** completa o que faltar sem mexer no que foi editado.

6. **Economia.** Em **Perfil → Administração → Painel de economia**, confira o saldo do Tesouro e o emitido pelo BCD (Đ10.000.000). Os parâmetros econômicos ficam na tabela `settings` e, por ora, **não têm tela**: consulte e altere pela API de admin (`GET /api/v1/admin/settings` e `PATCH /api/v1/admin/settings/:chave`, com o motivo; toda mudança vai para a auditoria). O teto diário de recompensas (Đ120) ainda é **provisório**.

7. **Teste de ponta a ponta com uma conta comum.** Entre com outro e-mail, cadastre-se, confira o saldo de Đ500, escolha o terreno no mapa, jogue um mini jogo e veja a recompensa na Carteira.

8. **Primeiro backup.** Espere o horário de `BACKUP_CRON` e confira no R2 o arquivo `backups/AAAA/MM/nd-<data>.dump.enc`. Se não quiser esperar, ajuste o cron para daqui a alguns minutos, confira e volte ao padrão.

## 7. Operação do dia a dia

### Publicar uma atualização

1. Faça o merge na `main` (pelo PR; o CI precisa estar verde).
2. Confirme que o último backup é recente (seção 6, passo 8).
3. Feche o jogo em **Mais → Manutenção do jogo** e reabra depois do passo 4 ([doc 51](51_MANUTENCAO.md)).
   No Easypanel, clique em **Deploy** **nesta ordem**:
   1. `ilc-api`: aplica as migrations novas.
   2. `ilc-worker`.
   3. `ilc` (web).
4. Confira `/api/health` e a `version`.

### Voltar atrás (rollback)

- O código volta pelo botão de deploys anteriores do Easypanel (reimplantar a imagem anterior).
- **As migrations só avançam.** Se uma migration nova já rodou, o código antigo precisa ser compatível com o schema novo. Em caso de dúvida, restaure o backup feito antes do deploy.

### Backup e restauração

- O worker gera um backup diário, criptografado com AES-256-GCM, em `r2://ilc/backups/...`. O último aparece em `system_status` (`worker.last_backup`).
- Configure no R2 uma regra de ciclo de vida (ex.: apagar `backups/` após 90 dias).
- **Teste a restauração** pelo menos uma vez antes de abrir ao público, num banco descartável. O comando está na seção 6 do `04`.
- Sem a `BACKUP_PASSPHRASE`, os backups não abrem.

### Rotação de segredos

- Troque a chave pelo serviço de origem (Resend, R2, Google, WAHA), atualize a variável no Easypanel e faça o deploy do serviço.
- `JWT_SECRET`: trocar encerra todas as sessões (todos precisam entrar de novo).
- Nunca guarde segredos no repositório, nem na documentação.

## 8. Checklist antes de abrir ao público

- [ ] `/api/health` com `db: true` e `worker: "ok"`.
- [ ] Teste de fumaça sem nenhum `✘`.
- [ ] Domínio com HTTPS válido e `PUBLIC_URL` igual a ele.
- [ ] `ADMIN_EMAILS` só com as pessoas certas.
- [ ] Postgres e `ilc-api` **sem** porta publicada.
- [ ] Auto Deploy desligado nos três apps (`ilc-api`, `ilc-worker` e `ilc`).
- [ ] Bairro inicial carregado e lotes livres suficientes para os primeiros cidadãos.
- [ ] Primeiro backup conferido no R2 e restauração testada.
- [ ] `BACKUP_PASSPHRASE` guardada fora do servidor.
- [ ] Cliente OAuth antigo do Google excluído e chave antiga do Resend revogada.
- [ ] Decisão do teto diário de recompensas registrada (hoje: Đ120, provisório).

## 9. APK (Android)

O APK abre o site de produção, então atualizações da web chegam sem novo APK. **Mas o endereço vem do build**: `apps/web/capacitor.config.ts` usa `CAP_SERVER_URL` e, sem ela, cai no domínio antigo (`ilc.narrowconnect.com.br`).

- Com o domínio novo, gere o APK com `CAP_SERVER_URL=https://<DOMINIO>`. O workflow `.github/workflows/android-apk.yml` **ainda não define essa variável**: inclua `CAP_SERVER_URL` no `env` do passo "Build web e sync Android" (é o `cap sync` que lê o endereço) antes de gerar o próximo APK.
- A `CORS_ORIGINS` da `ilc-api` já deve incluir `https://localhost` e `capacitor://localhost`.
- **Login com Google no APK (F5-14, 19/12/2026):** o APK usa o login **nativo** (plugin `@capgo/capacitor-social-login`, Credential Manager). O servidor não muda: o ID token sai com a audiência do **cliente Web** (`GOOGLE_CLIENT_ID`) e a API já o valida em `POST /auth/google`. Para funcionar, o Google Cloud precisa de um segundo cliente, do tipo **Android**:

  1. Pegue o SHA-1 da keystore de produção (na sua máquina, nunca no repositório):
     `keytool -list -v -keystore <caminho-da-keystore>.jks -alias <ALIAS>` e copie a linha `SHA1`.
  2. Em **Google Cloud → APIs e serviços → Credenciais → Criar credenciais → ID do cliente OAuth → Android**: pacote `com.ilc.cidadao` e o SHA-1 acima. É no **mesmo projeto** do cliente Web.
  3. Se o app for distribuído pela Play Store, cadastre também o SHA-1 de assinatura do Google Play.
  4. Não é preciso colocar o ID Android em variável nenhuma: o Google casa pacote e SHA-1.
  5. Gere o APK: *Actions → Android APK → Run workflow* na `main`, ou `gh workflow run android-apk.yml --ref main` e acompanhe com `gh run watch`. O workflow sobe `versionCode` a partir da `version` do `package.json` (2.1.0 → 21000), compila, assina, publica `apps/web/public/downloads/nacao-digital.apk` e faz commit na `main`.
  6. Faça o deploy do serviço `ilc` (web) para servir o APK novo e instale no aparelho. O aviso "Nova versão do app" aparece sozinho para quem já tem o app.

  Se o botão do Google falhar no aparelho, filtre o Logcat por `GoogleProvider`: ele mostra o pacote, o SHA-1 e o `webClientId` mascarado. O erro `28444 Developer console is not set up correctly` quase sempre é SHA-1 ou pacote diferente no cliente Android.

### Atualizar e baixar o app (APK 2.1.4 em diante)

![Baixar pelo site e atualizar por dentro do app](assets/instalacao/atualizar-app.png)

| Onde                                   | O que a pessoa vê                                                                                        |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| App 2.1.4 ou mais novo, desatualizado  | Janela ao abrir, com **Atualizar agora**: baixa com barra de progresso e abre o instalador do Android    |
| App 2.1.3 ou mais antigo               | **Baixar pelo Chrome** ou copiar o endereço, porque essas versões ignoram downloads dentro do app        |
| Site no Android, sem o app             | Convite para baixar, e o botão fixo na tela de login                                                     |
| Site no Android, com app antigo        | Oferta de atualizar, quando o Chrome informa a versão instalada                                          |
| Menu **Mais**                          | "Atualizar aplicativo" no app ou "Baixar o app para Android" no site, sempre à mão                       |

- "Depois" cala o aviso por um dia; versão mais nova volta a avisar na hora.
- **Segurança:** o atualizador (`ApkUpdaterPlugin.java`) só baixa por HTTPS do endereço do próprio app, em `/downloads/`; confere o SHA-256 do `version.json`, o nome do pacote e a versão. O Android confere a assinatura e pede a confirmação da pessoa.
- **Permissão nova:** `REQUEST_INSTALL_PACKAGES`. Se o app for para a Play Store, esta permissão e o atualizador precisam sair, porque a loja não aceita apps que se atualizam por fora.
- **Tamanho:** o APK não leva mais a cópia do site (nunca usada) nem o APK anterior. O workflow falha se passar de 12 MB.

## 10. Problemas comuns

| Sintoma | Causa provável | O que fazer |
| --- | --- | --- |
| A `ilc-api` encerra logo após subir | Variável obrigatória faltando ou inválida | Leia o log: ele lista cada variável. Em produção, confira `RESEND_API_KEY`, `MAIL_FROM` e `JWT_SECRET` (32+). |
| `/api/health` responde 503 | Sem conexão com o banco | Confira `DATABASE_URL`, o endereço `gbptsaln_ilc-postgres` (ou o do seu Postgres) e se o Postgres está de pé. |
| `/api/...` dá 502 ou 504 no domínio | `API_UPSTREAM` errado ou `ilc-api` parada | Use `http://gbptsaln_ilc-api:3000`, sem barra final. Confira o nome do projeto e do serviço. |
| O site abre, mas o login falha no navegador | `PUBLIC_URL` ou `CORS_ORIGINS` sem o domínio novo | Ajuste e reimplante a `ilc-api`. |
| O cookie de sessão não persiste | Acesso por HTTP | Em produção o cookie é `Secure`: use sempre HTTPS. |
| O código de acesso não chega por e-mail | Domínio do `MAIL_FROM` não verificado no Resend, ou chave errada | Rode o teste de fumaça e veja o painel do Resend. |
| O código não chega por WhatsApp | Sessão do WAHA fora de `WORKING`, ou `WAHA_*` errado | Reconecte a sessão e rode o teste de fumaça. Sem telefone, o código sai por e-mail. |
| `health` mostra `"worker":"parado"` | O worker não subiu, ou está sem o banco | Veja o log do `ilc-worker`. O batimento é a cada 1 min; "parado" é acima de 3 min. |
| O backup não aparece no R2 | `BACKUP_ENABLED` falso, ou `R2_*` faltando | O worker recusa subir com backup ligado e sem `R2_*`. Confira o log de subida. |
| 429 ao jogar ou entrar | Limite de requisições | `RATE_LIMIT_PER_MINUTE` (por IP) e limites próprios de login e partidas. |
| O APK mostra "Página da Web não disponível" com `net::ERR_CONNECTION_ABORTED` | O APK é só uma janela para o site (`https://ilc.narrowconnect.com.br`, definido em `CAP_SERVER_URL` no build). O servidor do domínio derrubou a conexão: serviço `ilc` parado ou nunca implantado, DNS ou HTTPS do domínio sem apontar para o Easypanel, ou domínio sem certificado | Abra o domínio no navegador do celular. Se não abrir lá também, o problema é do servidor: confira, no Easypanel, se o serviço `ilc` está de pé, o domínio e o HTTPS dele (e `/api/health`). Não é erro do APK. Só gere outro APK se o domínio mudar. |
| O Mundo abre vazio | Bairro inicial não carregado | Seção 6, passo 4. |
| O mini jogo diz "sem conteúdo" | Menos de 5 itens ativos | **Jogos → ajustes → Banco inicial**, ou ative itens. |

## 11. Referências

- Variáveis e integrações: [`04_FASE0_SETUP.md`](04_FASE0_SETUP.md), seções 3 a 6.
- Modelo de variáveis (só nomes): `.env.example`.
- Imagens: `Dockerfile` (web e alvos de CI), `Dockerfile.api`, `Dockerfile.worker` e `apps/web/nginx.conf.template`. Um teste (`packages/shared/src/dockerfiles.test.ts`) garante que os arquivos por serviço não se afastem do `Dockerfile`.
- CI: `.github/workflows/ci.yml` (testes e build das imagens) e `android-apk.yml`.
- Histórico e decisões: [`09_REGISTRO_DE_ACOES.md`](09_REGISTRO_DE_ACOES.md).

## 12. Troca de versão sem tela preta

**O que acontecia (reproduzido em 2026-12-24):** o site fica guardado no aparelho. Depois de um deploy, o service worker trocava os arquivos guardados pelos novos com a tela antiga ainda aberta. A primeira parte que ela ainda não tinha baixado (Mundo, Conflito, um jogo) já não existia, no aparelho nem no servidor, e a tela ficava preta até fechar e abrir. Como o APK abre o mesmo site, acontecia igual nele.

| Situação | O que o app faz agora | Onde |
| --- | --- | --- |
| Versão nova chega logo ao abrir, antes do primeiro toque | Recarrega sozinho | `src/fresh.ts` |
| Versão nova chega durante o uso | Espera a próxima troca de tela, para não perder o que a pessoa escreve ou joga | `src/router.ts` |
| Um pedaço do app não baixa, ou a tela quebra | Recarrega uma vez; se repetir em menos de um minuto, mostra Tentar de novo | `src/fresh.ts`, `ui/Crash.tsx` |
| O próprio app não abre | "Abrindo…" e depois um botão que limpa só os arquivos guardados (conta e avisos continuam) | `index.html` |
| Tela aberta de antes desta correção | O service worker novo a recarrega | `public/push-sw.js` |
| App dias no fundo | Ao voltar, pergunta se há versão nova | `src/fresh.ts` |
| Site fora do ar ou sem internet, no APK 2.5.0 | Página de dentro do APK, que volta sozinha quando o site responde | `public/sem-conexao.html` |
| O Android encerra a página por falta de memória, no APK 2.5.0 | A tela é refeita | `MainActivity.java` |

Só as duas últimas linhas dependem do APK novo. O resto vale para todos assim que o serviço `ilc` for reimplantado.

**Ordem do deploy:** `ilc-api`, `ilc-worker` e por último `ilc`, para a tela nova nunca falar com o servidor antigo.

