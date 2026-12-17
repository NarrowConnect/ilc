# Nação Digital — Contexto para desenvolvimento

> Documento de referência para quem for programar a reformulação do app ILC como **Nação Digital**.
> Junta o plano técnico *"Projeto Nação Digital — Reformulação do app ILC"* (16/12/2026) às regras de negócio aprovadas na compilação do planejamento (`01_PROJETO_NACAO_DIGITAL.md`).
> O roadmap de execução está em `03_ROADMAP_DESENVOLVIMENTO.md`.

---

## 0. Ordem de precedência das fontes

Quando duas fontes divergirem, vale esta ordem:

1. **Constituição Nacional da Democracia Gerenciada** e as decisões marcadas como *aprovadas* em `01_PROJETO_NACAO_DIGITAL.md` (Modelos C, SMG, separação de indicadores).
2. **Plano técnico de reformulação** (stack, infraestrutura, autenticação, dados, segurança).
3. **Valores ilustrativos** da compilação. São parâmetros iniciais e devem ficar **em configuração**, nunca fixos no código.

### Divergências já identificadas e como resolver

| Tema | Plano técnico dizia | Regra vigente (compilação) | Como implementar |
|---|---|---|---|
| Escala da pontuação do governo | 0–10.000, início em 5.000, 6 faixas | ILC e ICF de **0–100**, classes A–E, início em 100 | Usar 0–100. Guardar a escala antiga só em `legacy_score` para a migração; a regra de conversão está **pendente** |
| Ações no feed geram pontuação | Postar, comentar e ser curtido alimentam a pontuação | **Curtidas e popularidade não geram classificação cívica**; o ILC não depende de presença | O feed não mexe em ILC nem PMC. Pode pagar Đ por atividade, dentro do teto econômico |
| Pontos x moeda | Uma "pontuação" e Democratas | **Seis indicadores independentes** (Đ, PMC, XP, ILC, ICF, PP), sem conversão | Seis domínios separados; nenhuma função converte um no outro |
| Telefone obrigatório (OTP) | WhatsApp por OTP obrigatório | Telefone obrigatório **ainda não aprovado** | Implementar o OTP atrás de uma flag `REQUIRE_PHONE_OTP`; a confirmação de e-mail é alternativa |
| Abas | Feed, Carteira, Mundo, Conflito, Menu | Início, Carteira, Mundo, Defesa, Governo, Central de Jogos, Menu | Barra: **Início · Carteira · Mundo · Jogos · Governo**; Defesa é atalho; Menu é modal inferior (como no protótipo) |
| Conflito | Exclusivo da carreira militar, estilo Clash of Clans / Helldivers | Defesa **opcional**; civis contribuem com produção e logística | Eventos aceitam contribuição civil de suprimentos; tropas exigem carreira militar |
| Bots no Conflito e nas empresas | NPC administra empresa e age no conflito | Bots **não** emitem moeda, não alteram saldos fora das regras, não penalizam nem julgam | Bots agem só por intenções validadas pelas mesmas regras dos usuários |
| Promoção | Tempo + pontuação + provas + atividade | Conhecimento + **XP** + desempenho + tempo; PMC **não** é requisito de rotina; vagas limitadas | Regra por nível em `ranks`; vagas em `positions` |

---

## 1. Visão em uma frase

O ILC deixa de ser só fiscalização cívica e vira uma **plataforma de simulação nacional persistente**. Nela, o cidadão escolhe como participar (feed, carteira, economia tycoon 2.5D, governo, pesquisa e defesa opcional), e tudo se liga pela moeda **Democrata (Đ)**. **O servidor calcula tudo; o app só exibe e envia intenções.**

### Princípios que viram regra de código

| Princípio | Consequência técnica |
|---|---|
| Cidadania livre | Nenhum endpoint de uso comum exige carreira, cargo ou prova |
| Carreira opcional | `careers` é uma relação 0..n por usuário; licença e retorno à vida civil preservam o histórico |
| Evolução conquistada | XP e PMC só por regras do servidor; nunca compráveis |
| Indicadores independentes | Tabelas e serviços separados para Đ, PMC, XP, ILC, ICF e PP; sem joins que transfiram valor |
| Servidor manda | O cliente nunca envia valores de recompensa, só a intenção mais o id da atividade |
| Persistência | Workers mantêm produção, renda e pesquisa com todos os jogadores offline |
| Garantias | Nenhuma sanção automática sem notificação e defesa; o recurso suspende o efeito; o voto é secreto |
| Privacidade | Perfil privado por padrão; campos públicos são opt-in |

---

## 2. Stack

| Camada | Escolha | Observações |
|---|---|---|
| Monorepo | TypeScript, **pnpm workspaces** (ou npm workspaces) | `apps/web`, `apps/api`, `apps/worker`, `packages/shared`, `packages/db` |
| Front | **React + Vite + TypeScript**, PWA | Um código para web, iPhone (PWA) e Android |
| Android | **Capacitor** empacotando o build | Manter `appId` **`com.ilc.cidadao`** e a **mesma keystore** do APK atual |
| iPhone | PWA "Adicionar à Tela de Início" | Push no iOS só com PWA instalado e iOS 16.4+ |
| Jogo 2.5D | **PixiJS** dentro de uma tela React | Mapa isométrico do Mundo e, depois, Defesa; leve para celular fraco |
| API | **Node + Fastify + TypeScript** | Validação com zod (`fastify-type-provider-zod`) |
| Banco | **PostgreSQL + Drizzle ORM** | Migrations versionadas em `packages/db` |
| Tempo real | **WebSocket ou SSE** no Fastify | Feed, notificações, ticks econômicos, eventos de fronteira |
| Jobs | **pg-boss** (no Postgres) | Tick econômico, renda diária, OTP, bots, fechamento de eventos, backups, sem Redis |
| Imagens | **sharp → WebP** + **Cloudflare R2** (bucket `ilc`) | Upload por URL assinada; **SVG proibido** |
| Mensagens | **WAHA** (sessão `default`) e **Resend** (e-mail) | OTP e avisos |
| IA dos bots | **OpenRouter**, modelos gratuitos | Lista de modelos reserva, fila com limite por minuto, fallback roteirizado |
| Deploy | **Easypanel** | Serviços `web`, `api`, `worker`, `postgres`, `waha` |
| Ícones | **Lucide** (outline SVG) | Já usado no app antigo |

### Estrutura de pastas sugerida

```
apps/
  web/        React + Vite + PWA + Capacitor (android/, ios/)
    src/features/{auth,feed,carteira,mundo,jogos,governo,defesa,pesquisa,menu,admin}
    src/game/  cenas PixiJS (mapa isométrico)
  api/        Fastify: rotas por domínio, auth, websockets
    src/modules/{identity,ledger,civic,fiscal,merit,appeals,careers,academy,
                 economy,market,business,property,tax,budget,stability,
                 research,participation,defense,diplomacy,feed,games,bots,admin}
  worker/     pg-boss: jobs agendados e filas
packages/
  db/         schema Drizzle, migrations, seeds de configuração
  shared/     tipos, schemas zod, constantes, regras puras (cálculo de IR, PNR, etc.)
  ui/         (opcional) componentes e tokens de design
docs/       guias (00–03), referências em PDF, protótipo e assets
apk/          último APK (Git LFS ou só a versão atual)
```

> **Regra de ouro.** Fórmulas de negócio (IR progressivo, reabilitação, renda híbrida, demonstrativo empresarial, promoção) ficam em `packages/shared` como **funções puras testadas**. A API e o worker chamam essas funções; o front só as usa para *pré-visualizar*.

### Serviços no Easypanel

| Serviço | Conteúdo |
|---|---|
| `web` | Estático/PWA (build do Vite) |
| `api` | Fastify; também serve `/download/ilc.apk` |
| `worker` | pg-boss: ticks, renda, OTP, bots, fechamento de janelas, backup |
| `postgres` | Banco principal; `pg_dump` diário com cópia no R2 |
| `waha` | WhatsApp HTTP API |

### Variáveis de ambiente (nomes, sem valores)

| Variável | Uso |
|---|---|
| `DATABASE_URL` | Conexão Postgres |
| `ADMIN_EMAILS` | E-mails que viram administrador no login |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Login Google (o servidor **valida o ID token**) |
| `WAHA_URL` / `WAHA_API_KEY` / `WAHA_SESSION=default` | OTP e avisos por WhatsApp |
| `RESEND_API_KEY` / `MAIL_FROM` | E-mail |
| `R2_ACCOUNT_ID` / `R2_ACCESS_KEY` / `R2_SECRET` / `R2_BUCKET=ilc` | Storage |
| `OPENROUTER_API_KEY` | Bots e assistentes |
| `JWT_SECRET` | Sessão. **O servidor não sobe sem ele** |
| `REQUIRE_PHONE_OTP` | Flag: exige WhatsApp por OTP no cadastro (decisão pendente) |
| `CORS_ORIGINS` | Lista de origens permitidas |

---

## 3. O app antigo (ILC v1.4.0, removido do repositório)

O código antigo foi removido para começar do zero. O registro completo (dados, sementes, keystore, CI, backups) está em `docs/00_ILC_APP_ANTIGO.md`, e o código pode ser recuperado pelo commit `b2f82a0`.

| Item | Situação atual |
|---|---|
| Backend | `server.js` em Express, num único arquivo (cerca de 100 KB) |
| Banco | SQLite embutido (`node:sqlite`) com camada que imita `pg`; schema em `SQL/sqlite_schema.sql` |
| Front | React + Vite em JS (`src/App.jsx`), componentes `Jogos`, `DiarioOficial`, `ScoreChart`, `CertificatesGrid`, `AssistentesControle` |
| Mobile | Capacitor 8; `appId` `com.ilc.cidadao`; plugin próprio `AppUpdaterPlugin`; APK em `releases/android/` |
| CI | `.github/workflows/android-apk.yml`, `ios-ipa.yml`, `backup-offsite.yml` |
| Integrações | Google OAuth, WAHA, OpenRouter (assistentes dos ministérios), backup diário e offsite |
| Funcionalidades | Login, perfil, pontuação 0–10.000 com 6 faixas, eventos de pontuação com aprovação, certificados, eventos da Democracia, Diário Oficial com posts dos cidadãos, assistentes de IA, aba Jogos (missões diárias, quiz da Constituição, despacho de processos, memória dos emblemas) |
| Protótipo novo | `docs/prototipo/Prototipo_Nacao_Digital_Telas.pdf`: 19 telas da jornada do cidadão |

### Rotas atuais (para mapear a migração)

- **Auth:** `/api/auth/{google, google/callback, register, google-signup, login, forgot-password, reset-password}`
- **Cidadão:** `/api/citizen/{me, update-profile, update-nickname, audit-logs}`
- **Admin:** `/api/admin/{metrics, citizens, admins, users/:id/role, events, events/:id/resolve, event-types, certificates, audit-logs, backup}`
- **Democracia:** `/api/democracy-events` (CRUD, inscrição, participantes, webhook), `/api/civic-overview`
- **App:** `/api/app/android-version`, `/downloads/ILC-Cidadao.apk`, `/api/health`

### Falhas do app antigo que a reescrita **deve** corrigir

| Falha | Correção obrigatória |
|---|---|
| Recuperação de senha devolvia o código na resposta | OTP só por WhatsApp ou e-mail, guardado como **hash**, nunca na resposta |
| JWT e sessão com valor padrão no código | O servidor **recusa iniciar** sem segredos |
| Admin e demos com senha padrão | Admin só via `ADMIN_EMAILS`, sem senha semeada |
| Google aceitava `google_id` e e-mail sem validação | Validar o **ID token** com o Google |
| CORS aberto e sem rate limit | Lista de origens, rate limit, `@fastify/helmet` |
| Papéis operador e auditor não funcionavam | Papéis reais, conferidos no banco **a cada requisição** |
| Qualquer usuário mandava mensagem ao grupo oficial e editava o próprio título | Só admin e governo |
| Avatar como data URL no banco, inclusive SVG | R2 em WebP, sem SVG |
| Bloquear usuário não derrubava o token | Refresh token + `token_version` revogável |

> Se o app antigo ainda estiver no ar, **trocar já** os segredos e as senhas padrão dele.

---

## 4. Autenticação e onboarding

1. **Login:** "Entrar com Google" (ID token validado) ou e-mail com código de confirmação.
2. **Telefone:** no primeiro acesso, se `REQUIRE_PHONE_OTP` estiver ativo, o usuário informa o WhatsApp.
3. **Código:** a API gera OTP de **6 dígitos**, válido por **5 min**, salvo **só como hash**. Envia pelo WAHA, ou pelo Resend se o WhatsApp falhar.
4. **Limites:** **5 tentativas por código** e **3 envios por hora por número**. O telefone é único por conta, o que dificulta o farm de Đ.
5. **Configuração inicial:** nome, apelido, bio, interesses e **escolha de trajetória** (Cidadão comum, Empresário, Servidor), sem obrigação.
6. **Avatar:** foto do Google ou upload → sharp → WebP reduzido → R2.
7. **Emissão:** Carteira Nacional (`DG-000001`…), conta cidadã com **Đ500** (lançamento de abertura) e **1 terreno**.
8. **Fim:** convite para instalar (APK ou PWA) e entrada no Início.

**Sessões e papéis**
- **Tokens:** access token curto + refresh token rotativo. `users.token_version` invalida tudo ao bloquear.
- **Papéis:** `citizen` (padrão) e `admin` (via `ADMIN_EMAILS`, sincronizado a cada login).
- **Papéis institucionais futuros:** `operator`, `auditor`, diretor de subsistema, ministro. Separados das permissões técnicas e auditados (**o admin não vira autoridade monetária**).

---

## 5. Domínios e regras que o código precisa garantir

Cada domínio é um módulo da API com serviço próprio. As regras abaixo são **invariantes**: cada uma deve ter teste automatizado.

### 5.1 Ledger (Democratas)

- **`ledger_entries` só recebe inserção.** Campos: `id`, `debit_account_id`, `credit_account_id`, `amount_cents` (bigint > 0), `reason` (enum), `ref_type`, `ref_id`, `idempotency_key` (único), `created_at`, `meta`.
- **Saldo** = soma dos lançamentos. **Nenhum endpoint altera saldo diretamente.** O cache `account_balances` é atualizado na mesma transação.
- **Valores** sempre em **centavos inteiros** (1 Đ = 100). Código da moeda: `DMC`.
- **Tipos de conta:** `citizen`, `business`, `institution` (por ministério), `treasury`, `bcd_reserve`, `bcd_issuance`.
- **Emissão:** só a conta `bcd_issuance` cria Đ, por **ato de emissão autorizado** e registrado. Tributo é transferência para `treasury`.
- **Débitos:** saldo insuficiente → erro, sem saldo negativo, salvo crédito autorizado.
- **Concorrência:** `SELECT … FOR UPDATE` na conta de débito e `idempotency_key` em toda operação que o cliente possa repetir.

### 5.2 Renda cidadã (PRBC — Modelo C)

- **Renda garantida:** job diário à 00:00 (fuso `America/Sao_Paulo`) paga **Đ10** por cidadão ativo, Tesouro → cidadão, mesmo offline.
- **Renda complementar:** **Đ10** na primeira atividade concluída do dia (quiz, minigame, missão, evento). Única por dia, chave `prbc:{user}:{date}`.
- **Teto global diário de recompensas econômicas:** parâmetro `economy.daily_reward_cap` (valor pendente; o protótipo usa Đ120). Vale para jogos e missões; **não** vale para salários e lucros.
- **Metas semanais flexíveis:** perder um dia não zera nada, e **não há bônus de sequência punitivo**.

### 5.3 Indicadores cívicos

| Indicador | Faixa | Início | Fonte de variação |
|---|---|---|---|
| ILC | 0–100, classes A–E | 100 | Penalidades SARC confirmadas, restituições SRR |
| ICF | 0–100, classes A–E | Provisório | Infrações SIFT confirmadas, restituições SRR |
| PMC | 0..∞ | 0 | Concessões SRMC homologadas (+5/10/25/50/100) |
| XP | 0..∞ por carreira | 0 | Missões e funções da carreira |
| PP | Por projeto | 0 | Instalações e atividades de cientistas |

- **Tabelas de eventos** com histórico (`civic_events`, `fiscal_events`, `merit_awards`, `xp_events`, `research_contributions`). O valor atual sai da soma, com cache.
- **Nenhum serviço** lê um indicador para mudar outro (teste de arquitetura: módulos não importam serviços de escrita uns dos outros).

### 5.4 SARC (advertências)

- **Categorias I–V:** 2/5/10/20/40 pontos e validade de 30/60/90/180 dias ou processo direto.
- **Três advertências por infração equivalente:** orientação → reincidência → final → processo. Advertência isolada **não** retira pontos.
- **Ciclo do caso:** `aberto → notificado → prazo_defesa → decidido → (recurso) → encerrado`. Toda penalidade precisa de `fundamento`, `evidencia_ref`, `notificado_em`.
- **Proibido** tipificar opinião, crítica, crença ou manifestação pacífica. A lista de tipos é editável só por admin e auditada.
- **Sem decisão punitiva totalmente automatizada:** o sistema pode *sugerir*, mas a confirmação é humana (Homologação).

### 5.5 SIFT (fiscal)

- **Categorias I–V:** 2/5/10/20/40.
- **Proteções:** erro corrigido no prazo não perde pontos, e falta de dinheiro não é fraude.
- **Fluxo:** inconsistência → notificação → prazo → decisão → regularização ou medida → recurso.
- **Selo de Excelência Fiscal** para empresas classe A por N dias (parâmetro).

### 5.6 SRR (recursos e reabilitação)

- **Prazos:** advertência 15 dias; perda de pontos 30; classificação fiscal 30; novas provas a qualquer momento.
- **Efeito suspensivo.** Com o recurso aberto, a penalidade fica suspensa.
- **Julgamento:** quem aplicou não pode julgar (`appeals.judge_id ≠ case.decided_by`).
- **Resultados:** `deferido`, `parcial`, `indeferido`, `reaberto`.
- **PNR:** após regularização + 30/60/90/180/365 dias sem reincidência equivalente, restitui os pontos até 100 (job diário). O erro reconhecido restitui na hora.
- **Recorrer nunca gera penalidade.**

### 5.7 SRMC (mérito)

- **Fluxo:** indicação → comprovação → avaliação → homologação → registro → certificado (PDF/imagem) e notificação.
- **Graus:** I 25 · II 50 · III 100 · IV 200 · V 350 · VI 500 PMC.
- **Ordem Nacional do Mérito Democrático:** concessão manual por comissão.
- **PMC** não é transferível, comprável nem conversível, e não se perde por inatividade.
- **Exibição** no perfil é opt-in.

### 5.8 Carreiras e Academia

- **Carreiras:** Militar, Diplomática, Econômica, Científica, Engenharia, Administrativa. Principal + secundária opcional, licença e retorno.
- **Admissão:** 10 questões, aprovação com ≥ 60% e novas tentativas (cooldown parametrizável).
- **Promoção:** requisitos por patente em `ranks` (XP mínimo, missões, nota da prova, tempo) **e** vaga em `positions` (Modelo C). A qualificação pode existir sem vaga.
- **Militar (ilustrativo):** Soldado 0 · Cabo 100/60% · Sargento 250/65% · Tenente 500/70% · Capitão 1.000/75% · Major 2.000/80% · Coronel 4.000/85% · General 8.000/90% + avaliação.
- **Salário:** diário por nível (Đ60…350) com **60% base + 40% variável** por metas semanais (proposta, parametrizável), pago pelo Tesouro.
- **Ministros:** cargo de nomeação, nunca por XP.

### 5.9 Economia produtiva

**Empresas**
- **Registro:** no **CNE**; níveis I–V (Đ500…200.000 de referência); tipos `private`, `state` e `npc`.
- **Produção híbrida (Modelo C):** capacidade automática base + turno ativo do dono + funcionários + máquinas.
- **Limites da produção:** respeita estoque e matéria-prima; vira Đ **só** com venda ou contrato.
- **Demonstrativo diário:** receita − salários − insumos − manutenção = resultado; ILE 10% sobre o resultado positivo.
- **Falência** não gera infração cívica.

**Empregos e contratos**
- **Empregos:** vagas com salário pago do **caixa da empresa**; sem caixa, a vaga fica suspensa.
- **Contratos de autônomos:** tarefas curtas pagas pelo contratante (empresa, instituição ou NPC).

**Propriedades**
- **Mapa nacional compartilhado** com lotes (`plots`) individuais; registro no **CNP** (titularidade única).
- **Construções:** níveis I–IV.
- **Proteções:** inatividade não tira imóvel, e **não há confisco por pontuação**.

**Mercado (SMG)**
- **Produtos:** cada um tem categoria `strategic` (preço regulado), `essential` (faixa e referência) ou `common` (livre), e o preço de referência é calculado das transações.
- **Ordens:** compra e venda com retenção do **IC de 5%** na venda.

**Tributos (Modelo C)**
- **Pessoas:** IR progressivo mensal descontado na fonte (isento até Đ1.000; 5% até 3.000; 10% até 10.000; 15% acima).
- **Imóveis:** IPI de 0,5% ao mês sobre imóveis não isentos.
- **Isenções:** capital inicial, renda básica, recompensas de jogos, prêmios e primeira residência.

**Orçamento (Modelo C)**
- **Contas:** cada ministério tem conta institucional.
- **Despesas:** as ordinárias dentro do limite; as grandes exigem aprovação superior (Homologação).
- **Transparência:** Portal da Transparência com agregados, sem dados pessoais.

**Estabilidade (Modelo C)**
- **Painel:** circulação, PIB virtual, inflação (cesta de preços transacionados), empresas ativas e reservas.
- **Alertas:** pelas faixas 0–2% estável, 2–5% atenção, 5–10% instabilidade, > 10% crise.
- **Medidas:** só as **pré-autorizadas** rodam automaticamente.

### 5.10 Pesquisa (SNPD)

- **Árvore única nacional** (`technologies` com pré-requisitos, área, meta de PP, custo em Đ, materiais e tempo).
- **Fila de projetos** com N vagas, conforme universidades e laboratórios.
- **PP passivos:** tick do worker para instalações vinculadas a projetos financiados.
- **PP ativos:** atividades de cientistas.
- **Destino dos PP:** vão para `research_projects.pp_progress`, **nunca** para o usuário. O cientista recebe Đ e XP.
- **Desbloqueio:** só com meta de PP **e** demais requisitos; aplica efeitos (`technology_effects`) na economia e na defesa.

### 5.11 Participação popular (SNPP)

- **Elegibilidade:** só **projetos civis elegíveis**, com análise técnica, jurídica e orçamentária anotada.
- **Etapa 1:** aprovar ou rejeitar cada projeto (maioria simples dos votos válidos).
- **Etapa 2:** priorizar os aprovados.
- **Sigilo do voto:** `votes` guarda o voto separado da identidade (tabela de participação + tabela de cédulas sem `user_id`, ou criptografia). **Nunca** é usado para pontuação ou recompensa.
- **Igualdade:** 1 cidadão = 1 voto, sem peso por riqueza ou PMC e sem penalidade por não votar.
- **Matérias reservadas** ao Alto Comando ficam fora da votação.

### 5.12 Defesa e diplomacia (opcional)

- **Módulo voluntário.** Tropas e bases exigem carreira militar; civis contribuem com **suprimentos** produzidos (logística).
- **Filas de treino e upgrades** por tempo (`unit_queues`).
- **Eventos cooperativos de fronteira:**
  1. o evento abre uma janela de tempo;
  2. os participantes alocam unidades e recursos;
  3. **o servidor calcula** o resultado no fechamento (job);
  4. as recompensas autorizadas vão pelo ledger (Đ), por `xp_events` e, se cabível, com indicação ao SRMC.
- **Estoques e consumo:** itens abstratos (sem especificação de armas reais) e consumo com reposição.
- **Países vizinhos:** NPCs com estado de relação (aliança, amistosa, neutra, tensão, guerra).
- **Tratados:** alteram tarifas e acesso a mercados.

### 5.13 Feed, jogos e comunidade

- **Feed:**
  - paginação por cursor, stories de 24 h, posts com imagem (WebP/R2), curtidas e comentários;
  - **moderação** e denúncia;
  - **curtidas não mexem em ILC nem PMC**;
  - publicações oficiais dos ministérios (herdeiro do Diário Oficial).
- **Central de Jogos:** quizzes, minigames, missões, contratos e torneios. Validação de resultado no servidor (sessão de jogo com seed e respostas conferidas). Pagamento em Đ dentro do teto.
- **Desporto:** torneios da Secretaria Nacional de Desportos (Superliga, Copa); prêmios em Đ e medalhas sem conversão.

### 5.14 Bots e assistentes (OpenRouter)

- **Criação:** na Configuração, com nome, avatar, persona, tipo (jornalista, empresário, governante estrangeiro, professor, população, adversário), frequência e permissões.
- **Execução:** pelo worker, com **fila com limite por minuto**, **lista de modelos reserva** e **fallback roteirizado**.
- **Transparência:** **selo de assistente** obrigatório; nunca se passam por pessoas.
- **Regras:** passam pelo mesmo filtro de conteúdo e pelas mesmas regras econômicas.
- **Proibido:** emitir moeda, alterar saldo fora do ledger, aplicar penalidade ou julgar recurso.

### 5.15 Administração

- **Menu (modal inferior):** Pontuação e indicadores (todos), **Homologação** e **Configuração** (admins).
- **Homologação:** fila única de pendências (eventos de pontuação, admissões, promoções, certificados, conteúdo denunciado, grandes despesas) com aprovar/rejeitar e motivo.
- **Configuração:** parâmetros da economia, catálogo de eventos e tipos de infração, regras de carreira, gestão de bots, flags.
- **`audit_log`:** registra toda ação administrativa com dados antigos e novos (JSON), autor, IP e motivo.

---

## 6. Modelo de dados (visão de entidades)

> Lista de referência para o schema Drizzle. Campos essenciais por entidade; ajustar na implementação.

| Grupo | Entidades |
|---|---|
| Identidade | `users` (email, google_sub, phone, roles, token_version, status), `profiles` (citizen_no `DG-xxxxxx`, nome, apelido, bio, interesses, avatar_key, trajetória, privacidade JSON), `otp_codes` (hash, expira, tentativas), `sessions`/`refresh_tokens` |
| Ledger | `accounts`, `ledger_entries` (só inserção), `account_balances` (cache), `issuance_acts` |
| Cívico | `civic_infraction_types`, `civic_cases`, `warnings`, `civic_scores` |
| Fiscal | `fiscal_infraction_types`, `fiscal_cases`, `fiscal_scores`, `tax_assessments` |
| Mérito | `merit_nominations`, `merit_awards`, `certificates`, `honors` |
| Recursos | `appeals`, `rehabilitations` |
| Carreiras | `careers`, `career_memberships`, `ranks`, `positions`, `exams`, `exam_questions`, `exam_attempts`, `xp_events`, `missions`, `mission_runs`, `payroll` |
| Economia | `businesses` (CNE), `business_days` (demonstrativo), `jobs`, `employments`, `contracts`, `products`, `inventories`, `market_orders`, `trades`, `price_refs` |
| Propriedade | `regions`, `plots` (CNP), `buildings`, `building_levels`, `infrastructure` |
| Orçamento | `budgets`, `budget_lines`, `expenses`, `tenders` (licitações), `bids` |
| Estabilidade | `econ_snapshots`, `econ_alerts`, `econ_measures` |
| Pesquisa | `technologies`, `tech_prereqs`, `research_projects`, `research_contributions`, `technology_effects` |
| Participação | `snpp_cycles`, `snpp_projects`, `ballots_participation` (quem votou), `ballots` (voto sem user), `snpp_results` |
| Defesa | `armies`, `units`, `unit_queues`, `bases`, `supplies`, `battle_events`, `battle_contributions`, `nations`, `relations`, `treaties` |
| Social | `posts`, `stories`, `comments`, `reactions`, `reports`, `notifications` |
| Jogos | `games`, `game_sessions`, `game_results`, `tournaments`, `tournament_entries` |
| Sistema | `bots`, `bot_runs`, `settings`, `feature_flags`, `audit_log`, `legacy_*` (dados importados) |

---

## 7. Convenções de API e tempo real

- **REST por domínio:** `/api/v1/{dominio}/…`.
- **Validação:** zod nos dois lados (schemas em `packages/shared`).
- **Intenções, não valores:** por exemplo `POST /games/:id/sessions/:sid/finish {answers}`. O servidor calcula a recompensa.
- **Idempotência:** cabeçalho `Idempotency-Key` em POSTs financeiros e de recompensa.
- **Erros:** `{ code, message, details }` com códigos estáveis (`INSUFFICIENT_FUNDS`, `DAILY_CAP_REACHED`, `NOT_ELIGIBLE`, `APPEAL_OPEN`…).
- **Tempo real:** canal por usuário (notificações, saldo) e canais públicos (feed, eventos de fronteira, cotações).
- **Paginação** por cursor em listas longas (feed, extrato, auditoria).
- **Rate limit** por IP e por usuário. Mais rígido em auth e OTP.

### Jobs do worker (pg-boss)

| Job | Frequência |
|---|---|
| `prbc.daily_income` | Diário 00:00 |
| `business.daily_close` (produção automática, demonstrativo, ILE) | Diário |
| `payroll.weekly` (salário base + variável) | Semanal |
| `tax.monthly_ir` / `tax.monthly_ipi` | Mensal |
| `research.tick` (PP passivos, desbloqueios) | Horário |
| `defense.queue_tick` / `defense.event_close` | Minuto / fechamento de janela |
| `sarc.expire_warnings` / `srr.rehabilitation` | Diário |
| `market.price_refs` / `econ.snapshot` / `econ.alerts` | Horário / diário |
| `bots.act` | Conforme a frequência de cada bot |
| `otp.send` / `notify.whatsapp` / `notify.email` | Fila |
| `backup.pg_dump_r2` | Diário |

---

## 8. Front-end e design

### Navegação

- **Barra inferior:** **Início · Carteira · Mundo · Jogos · Governo**.
- **Defesa:** atalho no Mundo.
- **Menu:** modal inferior a partir do avatar.
- **Telas de referência:** `docs/prototipo/Prototipo_Nacao_Digital_Telas.pdf` (19 telas, 6 jornadas). Logo e imagens dos ministérios em `docs/assets/`.

### Tokens visuais (do app antigo)

```css
--bg:#050B14; --bg-2:#0B1629; --panel:#0E1B33; --border:#1E3459;
--gold:#D4AF37; --gold-light:#F3E5AB; --gold-dark:#997A15;
--text:#F1F5F9; --muted:#94A3B8; --success:#34D399; --warning:#EF4444;
--slate:#60A5FA; --violet:#A78BFA;
--font-title:'Bebas Neue'; --font-ui:'Barlow Condensed'; --font-body:'Inter';
```

### Diretrizes de interface

- **Layout e componentes:**
  - mobile first, com áreas seguras (`safe-area-inset`);
  - cartões com borda fina;
  - números grandes em Bebas Neue;
  - barras de progresso;
  - ícones Lucide.
- **Valores e cálculos:**
  - sempre mostrar o imposto e o líquido **antes** de confirmar;
  - mostrar o "por que ganhei/perdi" em cada lançamento.
- **Avisos nas telas sensíveis:**
  - advertências sempre com fundamento, evidência, prazo e botões *Regularizar* e *Contestar*;
  - textos de garantia visíveis ("Defesa é opcional", "Seu voto não gera recompensa nem penalidade", "Privado por padrão").
- **Universo fictício.** A Carteira Nacional deixa claro que é "documento do universo fictício, sem valor real".
- **Jogo isométrico:** PixiJS com arte **original**, sem copiar Foxhole, HOI4, Clash of Clans ou Helldivers.

---

## 9. Segurança, privacidade e qualidade

**Segredos e acesso**
- Segredos **só** no ambiente; o servidor falha ao iniciar se faltarem.
- Senha em claro nunca existe. Login por Google ou OTP; sem senha local no MVP.
- Uploads: verificar MIME e magic bytes, converter para WebP, limitar tamanho e **não aceitar SVG**.
- CORS por lista, `helmet`, rate limit e CSRF onde houver cookie.

**Dados**
- Minimizar dados pessoais. Perfil, saldo, ILC e ICF são privados por padrão. Voto secreto.
- Idade mínima, moderação e política de privacidade estão **pendentes de decisão**. Deixar as flags prontas.

**Integridade**
- Toda operação econômica tem teste de propriedade: a soma dos saldos é igual a emissões menos retiradas.
- Validar, nos testes, as regras de independência entre indicadores e de ninguém julgar o próprio caso.

**Operação**
- **Backups:** `pg_dump` diário no R2 + teste de restauração mensal.
- **Android:** mesmo `appId` e **mesma keystore**. A keystore fica **fora do repositório**, com cópia segura.
- **Testes:**
  - Vitest para regras puras e serviços;
  - testes de integração com Postgres (testcontainers ou banco efêmero);
  - Playwright para fluxos principais (cadastro, quiz → recompensa, extrato, recurso).

---

## 10. Migração do ILC antigo (script único e repetível)

1. Ler o `ilc.db` (SQLite) e importar `users`, `score_accounts`, `score_events`, `user_certificates`, `audit_logs` e `democracy_events`, **mantendo os UUIDs**.
2. O login por senha **não migra**: o usuário entra por Google ou OTP; o `username` antigo vira apelido.
3. Quem não tem celular informa no primeiro acesso (se `REQUIRE_PHONE_OTP` estiver ativo).
4. A patente cívica e o título hierárquico antigos viram **cargo inicial honorífico** na Carteira. **Não** viram patente militar nem PMC automaticamente.
5. A pontuação 0–10.000 fica em `legacy_score`. A regra de conversão para ILC 0–100 é **decisão pendente** e não deve agravar ninguém retroativamente (Decreto, art. 11).
6. O script é idempotente (upsert por UUID) e gera um relatório de inconsistências.

---

## 11. Decisões em aberto que afetam o código

| Decisão | Onde impacta | Default até decidir |
|---|---|---|
| Telefone obrigatório? | Onboarding | Flag `REQUIRE_PHONE_OTP=false` |
| Teto diário de recompensas | Jogos, missões | `daily_reward_cap = 12000` centavos (Đ120) |
| Salários, alíquotas e custos | Payroll, impostos, empresas | Valores da compilação, em `settings` |
| Conversão da escala antiga | Migração | Não converter; só `legacy_score` |
| Idade mínima e moderação | Cadastro, feed | Flags e fila de denúncia prontas |
| Mapa, países, regras de batalha | Defesa | Fase 6; só estrutura |
| Siglas SNC/SNPP | Textos | SNPP = Participação Popular; SNC = Cidadania; Carreiras = "Academia/Carreiras" |
| Usuários migrados (todos ou só com contato) | Migração | Importar todos; ativação no primeiro login |
