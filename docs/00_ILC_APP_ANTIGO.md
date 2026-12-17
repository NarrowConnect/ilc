# ILC Cidadão — Registro do aplicativo antigo (v1.4.0)

> O código do app antigo foi removido do repositório para começarmos a construção da **Nação Digital** do zero.
> Este documento guarda o que é preciso saber dele: dados, regras, integrações, operação e o **registro da keystore**.
> O código continua recuperável pelo histórico do git (seção 1).

---

## 1. Onde está o código antigo

| Referência | Valor |
|---|---|
| Último commit da `main` com o app completo | `b2f82a00c1f16f26dbe35c1ef15b8f750e070531` (25/11/2026) |
| Branch da limpeza | `claude/eager-lamport-7gj48x` |
| Recuperar uma pasta antiga | `git checkout b2f82a0 -- <caminho>` (ex.: `SQL/`, `jogos.js`) |
| Ver um arquivo antigo | `git show b2f82a0:server.js` |

> **Atenção.** Se o Easypanel faz deploy a partir da `main`, **não** faça merge desta limpeza na `main` enquanto o app antigo precisar ficar no ar. O deploy quebraria e o endpoint do APK sumiria. Desligue ou congele o serviço antigo antes, ou aponte o Easypanel para outra branch.

---

## 2. Visão geral

| Item | Valor |
|---|---|
| Nome | ILC Cidadão: Login do Cidadão / Índice de Lealdade Cívica |
| Versão final | **1.4.0** (versionCode 10400): "Aba Jogos: missões diárias, quiz da Constituição, despacho de processos e memória dos emblemas" |
| Domínio | `https://ilc.narrowconnect.com.br` |
| Hospedagem | VPS com Easypanel, **um único serviço** (Docker) + volume `/usr/src/app/data` |
| Backend | Node ≥ 22.16, Express 4, `server.js` (arquivo único, ~100 KB), sessões com `express-session` e JWT, Passport Google OAuth 2.0 |
| Banco | **SQLite embutido** (`node:sqlite`) com camada `db.js` que imita a API do `pg`. Arquivo `data/ilc.db`. Schema em `SQL/sqlite_schema.sql` (sementes só em banco novo, `PRAGMA user_version`) |
| Front | React 18 + Vite (JS, não TS), `src/App.jsx` grande + componentes (`Jogos`, `JogosRevisao`, `DiarioOficial`, `AssistentesControle`, `ScoreChart`, `CertificatesGrid`, `AppUpdatePrompt`, `ApkDownloadBanner`), ícones **lucide-react** |
| Mobile | Capacitor 8 (Android e iOS), plugin nativo próprio `AppUpdaterPlugin.java` (baixa e instala APK novo) |
| IA | OpenRouter (modelos gratuitos) para os assistentes dos ministérios |
| WhatsApp | WAHA |
| Migração anterior | Os dados vieram do Supabase/Postgres pelo script `scripts/migrate-from-supabase.js` |

---

## 3. Registro da keystore e do app Android

> **Nenhum segredo está escrito aqui.** Este é o *registro* de onde as coisas estão e de como foram configuradas.

| Item | Valor |
|---|---|
| `appId` / `applicationId` / `namespace` | **`com.ilc.cidadao`** |
| Nome do app | `ILC Cidadão` (`capacitor.config.json`, `webDir: dist`, `androidScheme: https`) |
| Esquema de versão | `versionName` = `version` do `package.json`; `versionCode = major*10000 + minor*100 + patch` (1.4.0 → 10400). **O app novo precisa continuar com versionCode > 10400** |
| Arquivo da keystore (local) | `android/ilc-apk/ilc.jks` (caminho relativo à pasta `android/`, declarado em `android/keystore.properties`) |
| Arquivo de credenciais local | `android/keystore.properties` (**fora do git**) com `storeFile`, `storePassword`, `keyAlias`, `keyPassword` |
| Assinatura no CI | Secrets do repositório no GitHub: `ANDROID_KEYSTORE_BASE64` (o `.jks` em base64), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` |
| Como o Gradle lia | Variáveis de ambiente `ANDROID_KEYSTORE_FILE`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`; sem elas, usava `keystore.properties`; sem nenhum dos dois, gerava APK sem assinatura |
| APK publicado | `releases/android/ILC-Cidadao.apk` + `releases/android/version.json` (`versionCode`, `versionName`, `notes`, `mandatory`) |
| Download | `GET /downloads/ILC-Cidadao.apk`; versão em `GET /api/app/android-version` (o app avisa e atualiza) |
| Redeploy após publicar APK | Secret `EASYPANEL_DEPLOY_HOOK` (URL do Deploy Webhook do serviço) |
| SDKs | `android/variables.gradle` (minSdk, compileSdk e targetSdk padrão do Capacitor 8); Java 21 (Temurin) no CI |

### Regras para o app novo

1. **Manter o mesmo `applicationId` (`com.ilc.cidadao`) e assinar com a MESMA keystore.** Sem isso, quem tem o app instalado não recebe a nova versão como atualização: o Android recusa e obriga a desinstalar.
2. **A keystore (`ilc.jks`) e as senhas existem só na máquina local e nos secrets do GitHub.**
   - Guardar uma **cópia segura fora do repositório**, por exemplo num gerenciador de senhas mais um backup cifrado.
   - Se perder a keystore, não há como publicar atualizações para os usuários atuais.
3. **Os secrets do GitHub continuam valendo no repositório** mesmo com o código removido. O novo workflow de APK pode reutilizar os mesmos nomes.
4. **O versionCode do primeiro APK da Nação Digital deve ser maior que 10400** (ex.: versão `2.0.0` → 20000).

### Checklist da keystore

- [ ] Confirmar que `android/ilc-apk/ilc.jks` existe na máquina local e abre com a senha (`keytool -list -v -keystore ilc.jks`).
- [ ] Anotar o alias e a impressão digital SHA-256 do certificado (saída do `keytool`) num lugar seguro.
- [ ] Guardar a cópia de segurança fora do repositório.
- [ ] Conferir que os 4 secrets `ANDROID_*` seguem cadastrados no GitHub.

---

## 4. Variáveis de ambiente usadas (nomes, sem valores)

| Variável | Uso |
|---|---|
| `DATA_DIR` | Pasta do `ilc.db` e dos backups (`/usr/src/app/data` no Docker) |
| `BACKUP_KEEP`, `BACKUP_KEEP_MONTHLY` | Retenção dos backups locais |
| `BACKUP_TOKEN` | Token (≥ 32 caracteres) do endpoint de backup externo |
| `SEED_DEMO` | Criava usuários de demonstração (**não usar**) |
| `SUPABASE_DATABASE_URL` | Só para a migração antiga do Supabase |
| `JWT_SECRET`, `SESSION_SECRET` | Sessão (**tinham valor padrão no código**, falha) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` | Login Google |
| `WAHA_BASE_URL`, `WAHA_API_KEY`, `WAHA_SESSION`, `WAHA_DEFAULT_CHAT_ID` | WhatsApp |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `ASSISTANTS_DISABLED` | Assistentes de IA |
| `PORT`, `NODE_ENV` | App |
| `VITE_API_BASE_URL` | `.env.mobile`: URL da API no build do APK |

### Secrets do GitHub Actions

`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`, `EASYPANEL_DEPLOY_HOOK`, `BACKUP_TOKEN`, `BACKUP_PASSPHRASE` (variável opcional `BACKUP_URL`).

---

## 5. Workflows de CI (removidos)

| Workflow | O que fazia |
|---|---|
| `android-apk.yml` | Ao subir a versão no `package.json` (push na `main`): build web → `cap sync` → `assembleRelease` assinado → commit do APK em `releases/android/` → chama `EASYPANEL_DEPLOY_HOOK`. Sem secrets, publicava APK sem assinatura na branch `apk-build` |
| `ios-ipa.yml` | Manual: gerava `.ipa` **sem assinatura** (macOS) para sideload via AltStore/Sideloadly |
| `backup-offsite.yml` | Diário às 03:00 (Brasília): baixava o banco por `/api/backup/offsite` com `BACKUP_TOKEN`, conferia, cifrava com `BACKUP_PASSPHRASE` e guardava como artifact por 90 dias. Restauração: `node scripts/backup-crypto.js decrypt arquivo.db.enc ilc.db` |

> **Os backups cifrados que ainda estão nos artifacts do GitHub** são a fonte para a migração de dados. Baixe e guarde o mais recente **antes que expire** (90 dias), com a `BACKUP_PASSPHRASE`.

---

## 6. Modelo de dados (SQLite)

| Tabela | Colunas principais |
|---|---|
| `users` | id, username, email, celular, google_id, password_hash, hierarchy_title, avatar_url, rank_title (padrão "Recruta"), rank_emblem_url, reset_code, reset_expires, status, created_at, updated_at |
| `roles` / `user_roles` | admin, usuario (operator e auditor existiam no Postgres antigo, mas não funcionavam) |
| `score_accounts` | user_id, started_score, current_score (0–10.000; início 5.000) |
| `score_tiers` | name, min_score, max_score, color, description, privileges |
| `score_event_types` | code, name, category (reward/penalty), points_delta, requires_approval, active |
| `score_events` | user_id, event_type_id, points_delta, description, evidence_url, status (pending/approved/rejected), occurred_at, approved_by |
| `merit_certificates` / `user_certificates` | Certificados por pontos e concessões |
| `audit_logs` | actor_user_id, entity_name, entity_id, action, old_data, new_data (JSON) |
| `democracy_events` / `democracy_event_participants` | Eventos da Democracia com inscrição, limite de vagas, webhook WhatsApp |
| `ministries` | code, name, mission, sort_order, assistente (nome, persona, contexto, posts e sugestões por dia) |
| `assistants`, `assistant_runs`, `assistant_tasks` | Assistentes de IA avulsos, execuções agendadas e tarefas |
| `feed_posts`, `feed_reactions`, `feed_comments` | **Diário Oficial**: posts de ministérios, assistentes e cidadãos (texto, câmera, galeria), com revisão |
| `app_settings` | Chave/valor (ex.: modelos do OpenRouter) |
| `game_missions`, `game_mission_claims`, `game_quiz_questions`, `game_cases`, `game_plays` | Aba Jogos: missões diárias, quiz, despacho de processos, memória. Conteúdo dos assistentes entra como `pending` até um admin aprovar |

### Faixas de pontuação (escala antiga 0–10.000)

| Faixa | Pontos | Cor |
|---|---|---|
| Vigilância Máxima | 0–1.999 | `#8A3D2F` |
| Restrito | 2.000–3.999 | `#4E6E8E` |
| Cidadão Comum | 4.000–5.999 | `#B9B19A` |
| Cidadão Exemplar | 6.000–7.999 | `#556B2F` |
| Herói Cívico | 8.000–9.499 | `#73B33A` |
| Alto Comando Honorário | 9.500–10.000 | `#B08A47` |

As "privileges" e restrições dessas faixas (proibição de trânsito, restrição de internet, fura-fila etc.) **não seguem para a Nação Digital**. Elas contrariam as garantias do ILC 2.0: classificação não restringe direitos.

### Tipos de evento de pontuação

| Código | Nome | Δ pontos | Aprovação |
|---|---|---|---|
| eleicao | Participação ativa em eleições nacionais | +100 | — |
| servico_militar | Serviço militar obrigatório concluído | +500 | — |
| trabalho_voluntario | Trabalho voluntário credenciado | +200 | — |
| doacao_sangue | Doação voluntária de sangue | +100 | — |
| exame_civico | Aprovação com excelência em exame cívico | +250 | — |
| campanha_nacional | Participação em campanhas estatais | +150 | — |
| denuncia_crime | Denúncia comprovada de ilícito/corrupção | +300 | Sim |
| medalha_oficial | Medalha de honra cívica oficial | +1.000 | Sim |
| multa_transito | Multa de trânsito gravíssima | −150 | — |
| falta_servico_obrigatorio | Falta a dever civil obrigatório | −300 | — |
| condenacao_criminal | Condenação criminal transitada | −1.000 | Sim |
| corrupcao_cargo | Corrupção em cargo público | −2.000 | Sim |
| seguranca_nacional | Ato contra a segurança da Pátria | −5.000 | Sim |
| participacao_diario | Participação no Diário Oficial (1º comentário do dia) | +10 | — |
| jogo_missao | Missão diária cumprida | +20 | — |
| jogo_quiz | Quiz da Constituição | +5 | — |
| jogo_despacho | Despacho de processos | +8 | — |
| jogo_memoria | Memória dos emblemas | +10 | — |

**Na Nação Digital** essas recompensas viram pagamentos em **Democratas**. Infrações passam pelo SARC/SIFT com defesa e recurso. Mérito passa pelo SRMC.

### Certificados de mérito

| Certificado | Pontos |
|---|---|
| Mérito Cívico | 100 |
| Serviço Distinto | 500 |
| Excelência Nacional | 1.000 |
| Honra Suprema | 5.000 |

### Patentes cívicas (campo `rank_title`)

Recruta → Soldado → Cabo → 3º Sargento → 2º Sargento → 1º Sargento → Subtenente → 2º Tenente → 1º Tenente → Capitão → Major → Tenente-Coronel → Coronel → General de Brigada → General de Divisão → **Marechal da Democracia**.

Na migração, a patente e o `hierarchy_title` viram **cargo inicial honorífico** na Carteira. Eles **não** viram patente militar da carreira nova nem PMC.

### Ministérios cadastrados

| Código | Ministério | Assistente |
|---|---|---|
| verdade | Ministério da Verdade (comunicação oficial, Diário Oficial, supervisão do ILC) | Sim, porta-voz solene |
| prosperidade | Ministério da Prosperidade (economia, trabalho, recompensas) | Sim, gestor otimista |
| defesa | Ministério da Defesa (segurança, ordem, penalidades) | Sim, oficial disciplinado |
| educacao | Ministério da Educação (formação cívica, exames, quizzes) | Sim, professor cívico |
| saude | Ministério da Saúde | Não |
| ciencia | Ministério da Ciência e Tecnologia | Não |

As imagens dos ministérios (`verdade`, `prosperidade`, `defesa`, `educacao`, `saude`, `ciencia`, `inteligencia`, `banco-central`) e o logo do ILC foram preservados em `docs/assets/`.

---

## 7. API antiga (para mapear a migração)

- **Auth:** `GET /api/auth/google`, `/google/callback`, `/google/app-return`; `POST /api/auth/register`, `/google-signup`, `/login`, `/forgot-password`, `/reset-password`
- **Cidadão:** `GET /api/citizen/me`, `/audit-logs`; `PUT /api/citizen/update-profile`, `/update-nickname`
- **Admin:**
  - `GET /api/admin/metrics`, `/citizens`, `/citizens/:id`, `/admins`, `/admins/candidates`, `/audit-logs`, `/event-types`, `/certificates`, `/backup`, `/backup/status`
  - `POST /api/admin/citizens`, `/citizens/:id/status`, `/users/:id/role`, `/events`, `/events/:id/resolve`, `/certificates/grant`, `/backup/restore`
  - `PUT` e `DELETE /api/admin/citizens/:id`
- **Democracia:** `GET/POST /api/democracy-events`, `PUT/DELETE /:id`, `POST /:id/register`, `GET /:id/participants`, `POST /:id/send-webhook`; `GET /api/civic-overview`
- **WhatsApp:** `POST /api/whatsapp/send-notification`
- **App e operação:** `GET /api/app/android-version`, `/downloads/ILC-Cidadao.apk`, `/api/health`, `/api/backup/offsite`
- **Diário Oficial, assistentes e jogos:** rotas em `ministerios.js` e `jogos.js`

---

## 8. Falhas conhecidas (não repetir)

| Falha | Correção na Nação Digital |
|---|---|
| Recuperação de senha devolvia o código na resposta | OTP só por WhatsApp/e-mail, guardado em hash |
| Segredos JWT e sessão com valor padrão no código | O servidor não sobe sem segredos |
| Admin e demos com senha padrão documentada (`SEED_DEMO`) | Admin só por `ADMIN_EMAILS` |
| Google signup aceitava `google_id` e e-mail sem validar | Validar o ID token |
| CORS aberto e sem rate limit | Lista de origens + rate limit + helmet |
| Papéis operador e auditor não funcionavam | Papéis reais checados por requisição |
| Qualquer usuário mandava mensagem ao grupo oficial e editava o próprio título | Restrito a admin e governo |
| Avatar como data URL no banco, inclusive SVG | R2 em WebP, sem SVG |
| Bloquear usuário não derrubava o token | Refresh token + versão revogável |
| 6 faixas no banco e 3 na tela | Taxonomia única (ILC A–E) |

> **Se o app antigo ainda estiver no ar:** troque já `JWT_SECRET`, `SESSION_SECRET` e as senhas padrão, e desative `SEED_DEMO`.

---

## 9. Migração de dados para a Nação Digital

1. **Fonte:** o `ilc.db` mais recente (volume do Easypanel ou backup cifrado dos artifacts).
2. **Importar** `users`, `score_accounts`, `score_events`, `user_certificates`, `audit_logs` e `democracy_events`, **mantendo os UUIDs**. Posts do Diário Oficial são opcionais.
3. **Login:** o login por senha não migra. Entrada por Google ou OTP; `username` vira apelido.
4. **Pontuação:** `current_score` (0–10.000) fica em `legacy_score`. A conversão para ILC 0–100 é **decisão pendente** e não pode agravar ninguém.
5. **Patente e título:** viram cargo inicial honorífico.
6. **Script:** idempotente (upsert por UUID), com relatório de inconsistências.
