# 05 — Fase 1: identidade, cidadania e Carteira

> O que foi construído na Fase 1, as regras garantidas por teste e como operar.
> Decisões de 17/12/2026: **telefone opcional**, **18 anos**, **sem migração** do app antigo, **deploy manual**.

## 1. Fluxo do cidadão

| # | Tela | O que acontece |
|---|---|---|
| 1 | Entrar | Informa e-mail **ou** celular e recebe um código de 6 dígitos (ou usa "Continuar com Google" no navegador) |
| 2 | Código | Com celular confirmado na conta, o código vai pelo **WhatsApp**; sem celular, por **e-mail**. Se o WhatsApp falhar, cai para o e-mail |
| 3 | Sua identidade | Nome de personagem, apelido único, data de nascimento (**18+**), bio e interesses |
| 4 | Trajetória | Cidadão comum, Empresário ou Servidor (tela 01) + aceite das regras |
| 5 | Carteira Nacional | Emite `DG-000001…`, conta cidadã com **Đ500** e **1 terreno** `CNP-…` reservado (tela 02) |
| 6 | Início | Saldo, renda do dia, meta semanal flexível, comunicados oficiais (tela 03) |
| 7 | Carteira | Extrato paginado, certificados (vazio até o SRMC) e patrimônio (tela 07) |
| 8 | Perfil | ILC 100 (A), ICF provisório, PMC 0, XP —; privacidade; foto; celular opcional (tela 08) |

Capturas reais (API + Postgres + navegador): [`docs/assets/fase1/`](assets/fase1/).

## 2. Regras garantidas (com teste automatizado)

| Regra | Onde |
|---|---|
| Soma dos saldos = total emitido; cache de saldo = soma dos lançamentos | `packages/core` `checkLedger` · teste "invariantes" |
| `ledger_entries` e `audit_log` só aceitam inserção (trigger no banco) | migrations `0001`, `0004` |
| Saldo nunca negativo (constraint + checagem com `FOR UPDATE`); 20 débitos simultâneos → 10 aceitos | teste "concorrência" |
| Idempotência: mesma chave não lança duas vezes; mesma chave com outros dados é recusada | teste "idempotência" |
| Renda garantida diária idempotente (`prbc:g:{user}:{data}`) e não paga conta bloqueada | teste "renda garantida" |
| Tesouro sem saldo: o job para e avisa (não deixa saldo negativo) | teste "Tesouro" |
| Menor de 18 anos não recebe cidadania; quem faz 18 hoje recebe | testes "UNDERAGE" |
| OTP nunca aparece na resposta; 5 tentativas; 3 envios/hora por destino; uso único | testes de OTP |
| Bloqueio derruba a sessão **na hora** (token_version + revogação dos refresh tokens) | teste "admin/bloqueio" |
| Refresh rotativo; reuso de token antigo revoga a família inteira | teste "refresh" |
| Celular sem conta: resposta igual, sem envio (não revela quem está cadastrado); o log da API registra, sem o número | teste "número sem conta" |
| Celular entra escrito com zero na frente, com 00 55 e com ou sem o nono dígito; o código vai para o número confirmado e só abre a conta que o recebeu | teste "entra pelo celular escrito…" |

## 3. API v1

Todas as respostas de erro: `{ code, message, details }`.

**Público**
- `GET /api/v1/config` — client ID do Google, idade mínima, valores de referência.

**Autenticação** (limite de 10 req/min por IP)
- `POST /api/v1/auth/otp/request` `{ identifier }` → `{ sent, channel, to }` (destino mascarado)
- `POST /api/v1/auth/otp/verify` `{ identifier, code }` → `{ accessToken, expiresIn, onboarded }` + cookie `nd_rt`
- `POST /api/v1/auth/google` `{ idToken }` → idem
- `POST /api/v1/auth/refresh` (cookie + cabeçalho `X-ND-Client`) → novo access token, cookie rotacionado
- `POST /api/v1/auth/logout`

Access token: JWT de 15 min, só em memória no app. Refresh: 30 dias, opaco, cookie `httpOnly; SameSite=Strict; path=/api/v1/auth`.

**Cidadão** (Bearer)
- `GET /api/v1/me` · `POST /api/v1/me/onboarding` · `PATCH /api/v1/me/profile` · `PUT /api/v1/me/privacy`
- `POST /api/v1/me/phone` `{ phone }` → código pelo WhatsApp · `POST /api/v1/me/phone/verify` `{ phone, code }` · `DELETE /api/v1/me/phone`
- `POST /api/v1/me/avatar` (multipart, até 8 MB; convertido em WebP; SVG recusado)
- `GET /api/v1/wallet` · `GET /api/v1/wallet/statement?cursor=&limit=` · `GET /api/v1/announcements`

**Administração** (papel `admin`, vindo de `ADMIN_EMAILS` a cada login)
- `POST /api/v1/admin/users/:id/block` `{ reason }` · `POST …/unblock`
- `POST /api/v1/admin/issuance` `{ amountCents, justification }` + cabeçalho `Idempotency-Key` (ato de emissão BCD → Tesouro)
- `GET /api/v1/admin/ledger/check` (invariantes do ledger)
- `POST /api/v1/admin/announcements` `{ title, body, ministry? }`
- `GET /api/v1/admin/settings` · `PATCH /api/v1/admin/settings/:key` `{ value, reason }` (valor antigo vai para a auditoria)

Tudo que a administração faz fica em `audit_log` com autor, motivo e IP. O painel visual de administração entra numa fase seguinte; até lá, use a API (exemplo na seção 6).

## 4. Economia da Fase 1

| Parâmetro (`settings`) | Valor | Status |
|---|---|---|
| `bcd.initial_issuance` | Đ10.000.000 (ato de emissão automático na 1ª subida) | **aprovado** (17/12/2026) |
| `citizen.initial_balance` | Đ500 | ilustrativo |
| `citizen.initial_plots` | 1 | ilustrativo |
| `prbc.guaranteed_daily` | Đ10, todo dia 00:00 (America/Sao_Paulo) | aprovado |
| `auth.min_age` | 18 | aprovado (17/12/2026) |

Com Đ10.000.000 no Tesouro, cabem por exemplo 1.000 cidadãos por ~950 dias de renda garantida, ou 10.000 cidadãos por ~50 dias, antes de um novo ato de emissão. O job avisa em `system_status` (`prbc.last_run`) e falha se o Tesouro acabar.

## 5. App Android (APK)

- Projeto Capacitor em `apps/web/android`, `appId com.ilc.cidadao`, **mesma keystore** do app antigo (secrets `ANDROID_KEYSTORE_*` já existentes no GitHub).
- O APK abre `https://ilc.narrowconnect.com.br`: mudanças na web chegam sem novo APK.
- Versão = `version` do `package.json` da raiz (2.0.0 → versionCode 20000, maior que o 10400 do app antigo; instala por cima).
- **Publicar:** Actions → *Android APK* → *Run workflow* na `main`. O workflow assina, confere a assinatura e grava `apps/web/public/downloads/nacao-digital.apk` + `version.json` na `main`. Depois, **Deploy** do serviço `web`.
- **Instalação do app (18/12/2026, pedido do dono):** a tela de login e a tela inicial perguntam **"Quer baixar o aplicativo?"** numa folha que sobe de baixo (`InstallPrompt` em `apps/web/src/InstallBanner.tsx`; regras em `apps/web/src/install.ts`, com teste).
  - **Android:** "Baixar APK" quando `/downloads/version.json` existe e, se o Chrome oferecer, "Instalar pelo navegador" (PWA).
  - **iPhone (28/12/2026):** o iPhone não deixa o site instalar por um botão, então `IosInstall.tsx` mostra o caminho mais curto do navegador em que a pessoa está (`iosWay`, com teste):
    - Safari 26 ou mais novo: três pontinhos, Compartilhar, Adicionar à Tela de Início, Adicionar. Safari anterior e Chrome: começa em Compartilhar.
    - Instagram, Facebook e Threads: o caminho para abrir no navegador e **Copiar endereço**. O endereço copiado (`/?instalar=1`) já abre os passos no Safari.
    - Outras janelas e navegadores: botão **Abrir no Safari** (`x-safari-https:`), com a cópia do endereço como reserva.
    - No Safari do iPhone, uma seta aponta para a barra de baixo, onde começam os toques. No iOS 26 a janela deixa um espaço no fim, porque a barra pode flutuar por cima da página, e o último passo lembra de deixar **Abrir como App da Web** ligado.
    - Botão fixo **Instalar no iPhone** no login e em Mais; os mesmos passos em Avisos no celular. **Já instalei** encerra o convite, porque o Safari não conta ao site que o ícone existe.
    - **Entrada automática:** o iPhone copia os cookies do Safari ao instalar. Com a mesma sessão nos dois lados, a segunda troca do refresh token parecia roubo e tirava a pessoa dos dois. Agora, quem abre os passos já conectado recebe um segundo cookie (`nd_icone`, httpOnly, 1 hora, uso único, `POST /auth/handoff`), que vira uma sessão própria na primeira abertura pelo ícone (`X-ND-Client: icone`). A proteção contra reuso continua igual, e sair no Safari cancela o passe que não foi usado.
    - **A conferir num iPhone de verdade:** a cópia do cookie, o **Abrir no Safari** e os nomes dos botões. Se a cópia falhar, o app só pede para entrar.
    - Telas: `assets/instalacao/iphone-passos.jpg`.
  - **Computador:** só quando o navegador oferece instalar o PWA.
  - **Não pergunta a quem já tem o app:** dentro do APK; aberto como PWA; quando o Chrome no Android acha o APK ou o PWA em `getInstalledRelatedApps()` (o manifest lista `com.ilc.cidadao` e o próprio PWA; o APK declara o site em `asset_statements`, nos `strings.xml`); ou quando o aparelho já abriu o app antes ou instalou o PWA (marca local).
  - **"Agora não"** guarda a escolha por 7 dias no aparelho.
  - **Limites:** a detecção do APK só funciona a partir do APK que já traz o `asset_statements` (o próximo publicado); no iPhone o Safari não enxerga o PWA instalado, então a instrução volta depois de 7 dias.
  - Dentro do APK continua o aviso "Nova versão" quando `version.json` for maior que o instalado.
  - Capturas: `docs/assets/instalacao/`.
- **Login com Google no APK:** nativo desde 19/12/2026 (F5-14), com o plugin `@capgo/capacitor-social-login`. O Google bloqueia login dentro de WebView, então o APK não usa o botão web. Exige um cliente OAuth **Android** (pacote `com.ilc.cidadao` e SHA-1 da keystore); passo a passo no doc 11, seção 9.

## 6. Operação

Publicar um comunicado (troque `TOKEN` pelo access token de um admin):

```bash
curl -X POST https://ilc.narrowconnect.com.br/api/v1/admin/announcements \
  -H "Authorization: Bearer TOKEN" -H "Content-Type: application/json" \
  -d '{"title":"Bem-vindos","body":"A renda garantida cai todo dia às 00:00.","ministry":"Ministério da Economia"}'
```

Conferir o ledger: `GET /api/v1/admin/ledger/check` deve devolver `"ok": true`.

## 7. Fora desta fase

- Renda complementar (Đ10 pela 1ª atividade do dia) — liga na Fase 2 com a Central de Jogos.
- Certificados — Fase 4 (SRMC).
- Mapa e localização do terreno — Fase 5.
- Perfil público de outros cidadãos (respeitando a privacidade) — junto do Feed (Fase 3).
