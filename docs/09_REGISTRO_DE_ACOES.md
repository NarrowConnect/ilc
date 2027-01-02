# 09 — Registro de ações e decisões

Histórico em ordem de tudo o que foi criado, pensado, estruturado e decidido no Projeto Nação Digital. Cada entrada diz **o que** foi feito, **por quê**, **onde** ficou e **o que ficou pendente**.

- **Regra:** toda entrega, decisão do dono, mudança de rumo ou incidente ganha uma entrada aqui. As regras de trabalho estão em [`../CLAUDE.md`](../CLAUDE.md).
- **Formato:** `### AAAA-MM-DD — título`. Depois vêm os blocos **Feito**, **Decidido** (com quem decidiu), **Onde** (arquivos e commits) e **Pendente**.

---

## Painel rápido

| Item | Estado |
|---|---|
| Fase 0 — Fundação | Código pronto e testado. Falta o deploy manual no Easypanel. |
| Fase 1 — Identidade e Carteira | Código pronto e testado. Falta o deploy e o teste em aparelho. |
| Fase 2 — Motor de recompensas | Só o motor está pronto. Os jogos viram mini jogos do Mundo. |
| Mundo piloto 3D | **Aprovado.** Tem editor de admin, popup e tela completa, e os terrenos dos cidadãos no mapa. |
| Fase 5 — começo | Quiz Diário e Constitucional, aceleradores proporcionais e obras com duração real no terreno (18/12/2026). |
| Guia militar (Fase 7) | Documentado. Três decisões já tomadas. |
| PR | #3 aberto na branch `claude/eager-lamport-7gj48x`. O CI fica verde a cada entrega. |

### Decisões pendentes do dono

| Decisão | Afeta |
|---|---|
| Teto diário de recompensas (Đ120 provisório) | Fase 2 / mini jogos |
| Tabela de Đ e de aceleradores por mini jogo | Mini jogos (Fase 5) |
| Regras de cada mini jogo | Mini jogos |
| Pontos abertos do guia militar (fórmulas, valores, bots, offline) | Fase 7 |
| Alíquotas, preços, custos e orçamento | Fase 5 |

---

## 2026-12-17 — Protótipo de telas

- **Feito:** protótipo de 19 telas em 6 jornadas, com prints e PDF, a partir de `Projeto_Nacao_Digital_Compilacao_Completa.pdf`.
- **Onde:** `docs/prototipo/` (commit `7954697`).

## 2026-12-17 — Documentação base: compilação, contexto e roadmap

- **Feito:** três guias:
  - `01` com as regras de negócio do planejamento;
  - `02` com stack, arquitetura, invariantes, modelo de dados e segurança;
  - `03` com o roadmap de 9 fases, critérios de saída e estimativa de esforço.
- **Onde:** `docs/01`–`03` (commit `c2537a2`).

## 2026-12-17 — Limpeza do repositório

- **Feito:**
  - código do app antigo (ILC Cidadão v1.4.0) removido;
  - registro do app antigo e da keystore mantido, sem segredos;
  - PDFs de origem salvos.
- **Decidido (dono):**
  - o app antigo pode ser desligado;
  - não haverá migração de dados.
- **Onde:** `docs/00_ILC_APP_ANTIGO.md`, `docs/referencias/` (commit `92a6088`).

## 2026-12-17 — Fase 0: fundação

- **Feito:**
  - monorepo pnpm (Node 22, TS 5.9) com `shared`, `db`, `core`, `api`, `worker` e `web`;
  - integrações R2, Resend e WAHA;
  - backup criptografado;
  - Dockerfile;
  - CI com testes, imagens Docker e APK;
  - o servidor recusa subir sem os segredos.
- **Decidido (dono):**
  - o domínio novo substitui `ilc.narrowconnect.com.br`;
  - os serviços são R2 (bucket `ilc`), Resend, WAHA e Google OAuth;
  - o deploy no Easypanel é manual, sem deploy automático, e pode ser feito via PR;
  - as chaves do Resend e do Google serão recriadas pelo dono.
- **Onde:** `docs/04_FASE0_SETUP.md` (commits `ff2588e`, `75e4601`, `97814be`).
- **Pendente:** deploy no Easypanel.

## 2026-12-17 — Fase 1: identidade, cidadania e Carteira

- **Feito:**
  - login com Google e OTP;
  - JWT com refresh rotativo e detecção de reuso;
  - onboarding;
  - Carteira Nacional com ledger de partidas dobradas;
  - Đ500 iniciais e um terreno para cada cidadão;
  - renda diária garantida (PRBC);
  - telas Início, Carteira e Perfil;
  - APK assinado com a keystore antiga.
- **Decidido (dono):**
  - idade mínima de 18 anos;
  - telefone opcional: com telefone, o OTP vai por WhatsApp; sem telefone, por e-mail;
  - emissão inicial do BCD de Đ10.000.000, aprovada.
- **Onde:** `docs/05_FASE1_IDENTIDADE_CARTEIRA.md` (commit `b3ae9f8`).
- **Pendente:** deploy e teste em aparelho Android e iPhone.

## 2026-12-17 — Mudança de rumo: o Mundo é o jogo principal

- **Decidido (dono):** o Mundo é o jogo principal. Os jogos antigos não serão portados como estão: viram **mini jogos dentro do Mundo**, abertos pelos prédios. Os mini jogos são feitos depois do desenho do Mundo.

  | Mini jogo | Prédio |
  |---|---|
  | Despacho | Ministério |
  | Quiz da Constituição | Escola |
  | Memória dos Emblemas | Museu |
- **Consequência:** a Fase 2 entregou só o motor de recompensas.

## 2026-12-17 — Fase 2: motor de recompensas

- **Feito:**
  - sessões de atividade validadas no servidor, com seed, estado secreto, tempo mínimo e prazo, finalizadas uma vez só;
  - `reward_grants` append-only;
  - teto diário com trava por usuário;
  - renda complementar;
  - meta semanal;
  - painel de economia para admin (`/admin/economia`);
  - job que expira sessões abertas.
- **Decidido (dono):**
  - escopo "só o motor";
  - teto diário "decidir depois" (Đ120 fica provisório).
- **Onde:** `docs/06_FASE2_MOTOR_RECOMPENSAS.md`, migrations `0005` e `0006` (commit `e13dc94`).
- **Incidente:** o job `apk` do CI falhou com 429 do Maven Central. Uma nova execução passou.

## 2026-12-17 — Mundo piloto 3D com editor

- **Decidido (dono):**
  - mundo em 3D, mostrado como mapa isométrico 2.5D;
  - com prédios, lotes e áreas;
  - estilo cartoon flat, "simples mas bem feitinho";
  - prédios característicos de cada instituição;
  - o admin pode modelar o mundo inicial do piloto.
- **Feito:**
  - three.js com câmera ortográfica isométrica;
  - modelos feitos em código, com arte original;
  - mapa de 40×40 lotes, renderizado em blocos de 8×8;
  - ruas que se conectam sozinhas;
  - giro de 90° e zoom;
  - editor de admin: colocar, mover, girar, renomear e remover, além de um pincel para peças de 1 lote;
  - bairro inicial com 457 elementos;
  - trava no banco e auditoria em toda edição;
  - o pacote 3D carrega só ao abrir o Mundo.
- **Onde:** `docs/07_MUNDO_PILOTO.md`, `packages/shared/src/world*.ts`, `packages/core/src/world.ts`, `apps/web/src/world/`, migration `0007` (commit `bea6a9d`).
- **Perguntas do dono respondidas:**
  - Android e iOS pelo PWA: sim.
  - Login com Google:
    - funciona na web e no PWA;
    - no APK ficou oculto, porque o Google bloqueia login dentro de WebView;
    - **o dono pediu o login nativo no APK depois do Mundo.**

## 2026-12-17 — Mundo em tela cheia, popup e tela completa

- **Decidido (dono):**
  - o mapa ocupa a tela toda, com só o header e o menu de baixo;
  - as ações de cada parte do mundo são feitas por modais;
  - o zoom **+/−** fica;
  - **padrão:** primeiro um popup com as ações básicas; as opções do popup abrem uma tela completa (info, editar e outras que vierem).
- **Feito:**
  - header translúcido sobre o mapa;
  - popup preso ao ponto tocado, que acompanha arraste, giro e zoom:
    - prédio: Info e Jogar (em breve); o admin vê também Mover, Girar e Editar;
    - área livre (admin): Construir;
    - prévia: Girar, Colocar e Cancelar, com prévia verde ou vermelha e o motivo quando não cabe;
  - telas completas:
    - Informações;
    - Editar (renomear, mover, girar, remover com confirmação);
    - Construir (catálogo por categoria; aberto a partir de um lote, já mostra a prévia nele).
- **Onde:** `apps/web/src/screens/World.tsx` e `World.css`, `scene.ts` (`screenPoint` e `onFrame`), capturas em `docs/assets/mundo/` (commit `e1fefd4`).

## 2026-12-17 — Guia do sistema militar (Fase 7)

- **Feito:**
  - PDF salvo em `docs/referencias/`;
  - resumo técnico em `docs/08_DEFESA_SISTEMA_MILITAR.md`;
  - Fase 7 do roadmap reescrita a partir do guia: combate híbrido em ciclos, divisões, recrutamento, províncias, logística e nações bot com as mesmas regras.
- **Decidido (dono):**
  - o mapa de guerra é **separado** do Mundo 3D: um mapa de províncias aberto a partir do Ministério da Defesa;
  - **aceleradores e construções com duração real entram na Fase 5**, junto com os mini jogos (eles pagam aceleradores além de Đ);
  - o protótipo de combate segue a **ordem do roadmap**, depois das Fases 5 e 6.
- **Decidido depois (dono):** o mapa de guerra é **em 3D**, no estilo dos jogos de grande estratégia:
  - um mapa-múndi com províncias e fronteiras;
  - as peças do conflito em 3D (divisões, estruturas, setas de ordens, batalhas).

  A arte é original e a **geografia é fictícia**: continentes inventados, não a Terra real. O mapa sai na Fase 7, junto com o combate, sem protótipo antecipado. A direção visual está no doc 08.
- **Também colocado na Fase 5:** a população virtual (100 mil habitantes; 4 dias reais = 1 ano simulado).
- **Onde:** commits `c78beec` e `f9a9176`.

## 2026-12-17 — CI: cache do Gradle

- **Incidente:** o job `apk` falhou pela segunda vez com 429 do Maven Central, porque cada build baixava tudo de novo.
- **Feito:** `gradle/actions/setup-gradle@v4` adicionado ao workflow do APK, que agora guarda as dependências entre execuções.
- **Onde:** `.github/workflows/android-apk.yml` (commit `d642b93`).

## 2026-12-17 — Guia de trabalho e registro de ações

- **Pedido do dono:** "Toda ação criada, pensada e estruturada documente e gere um md para você se guiar quando precisar."
- **Feito:**
  - `CLAUDE.md` na raiz, com regras de trabalho, mapa do código, invariantes, padrões de interface, Git e CI, e como documentar;
  - este registro.
- **Regra nova:** cada entrega ou decisão atualiza este registro, o doc da área, o roadmap e, quando for o caso, o `CLAUDE.md` e o README.

## 2026-12-17 — Mundo aprovado; terrenos dos cidadãos no mapa

- **Decidido (dono):**
  - **o visual e a interação do Mundo estão aprovados**;
  - **o cidadão escolhe o lote** do terreno no mapa, com a opção "Escolher por mim";
  - quando os lotes acabam, **o admin abre novos lotes**, e o terreno fica "aguardando lote";
  - quem visita vê **só dados públicos**; o nome do dono aparece só se ele ligar a opção no Perfil.
- **Feito:**
  - migration `0008`: `plots.world_object_id` (único, `ON DELETE RESTRICT`) e `placed_at`;
  - no domínio (`packages/core/src/world.ts`):
    - `claimLot`, com trava e "escolher por mim" pelo lote mais perto do centro;
    - `mapPlots`, que aplica a privacidade;
    - `myPlots` e `lotStats`;
    - proteções `LOT_OWNED` e `WORLD_HAS_OWNERS`;
  - na API: o `GET /world` traz os terrenos, e entrou `POST /world/plots/claim`;
  - na interface:
    - aviso "Onde fica o seu terreno?";
    - modo de escolha com os lotes livres em verde;
    - pino dourado no meu terreno e bandeira azul nos dos outros;
    - botão de casa no header;
    - popup e tela do terreno;
    - contador de lotes livres e de cidadãos esperando na tela Construir;
    - nova opção de privacidade "Meu nome no terreno do Mundo";
    - a Carteira mostra o lote de cada terreno;
  - testes: 5 novos de integração (`land.integration.test.ts`, inclusive concorrência) e a rota no teste da API.
- **Onde:** `docs/07_MUNDO_PILOTO.md` (seção "Terrenos dos cidadãos"), capturas `docs/assets/mundo/terreno-*.png`.
- **Pendente:** construir no terreno (níveis I–IV) e mudar a finalidade ficam para a Fase 5, com duração real e aceleradores.

## 2026-12-17 — Mini jogos nos prédios do Mundo

- **Decidido (dono):**
  - conteúdo: **banco inicial + admin** (IA fica para a Fase 8);
  - recompensas: **tabela atual** (Quiz Đ30, Despacho e Memória Đ20), proporcional à nota, só com nota ≥ 60%;
  - formato: **curtas, cerca de 1 min** (Quiz 5 × 20 s, Despacho 5 × 45 s, Memória 8 pares em 90 s).
- **Feito:**
  - migration `0009`: tabela `minigame_items`;
  - banco inicial com 42 perguntas e 22 processos, escrito a partir de `docs/01`; carga automática na primeira subida;
  - o motor aceita `start` assíncrono, com acesso ao banco;
  - Quiz, Despacho e Memória registrados no motor, com gabarito só no servidor; a Memória é refeita jogada a jogada no servidor;
  - admin: listar, criar, editar, desativar e completar o banco inicial, tudo na auditoria;
  - telas: "Jogar" no popup e na tela do prédio, jogo em tela completa (início, partida com relógio, resultado com correção), aba Jogos e `/admin/jogos`;
  - testes: 6 de integração no core, 1 na API e 3 de regras puras (78 no total).
- **Onde:** [`docs/10_MINI_JOGOS.md`](10_MINI_JOGOS.md), capturas em `docs/assets/minijogos/`.
- **Limitação registrada:** na Memória o tabuleiro vai ao aparelho; o tempo mínimo e o teto diário limitam o abuso.
- **Pendente:** teto diário definitivo; aceleradores por mini jogo (Fase 5).

## 2026-12-18 — Guia de deploy no Easypanel

- **Contexto:** o PR #3 foi mergeado na `main` em 17/12/2026 (testes, imagens Docker e APK verdes). O próximo passo operacional é publicar.
- **Feito:** [`11_DEPLOY_EASYPANEL.md`](11_DEPLOY_EASYPANEL.md), com:
  - pré-requisitos e contas (domínio novo, R2, Resend, WAHA, Google);
  - arquitetura e o passo a passo de Postgres, `api`, `worker` e `web`;
  - variáveis por serviço, conferidas contra o código (`packages/shared/src/env.ts`);
  - primeiro acesso: admin por `ADMIN_EMAILS`, bairro inicial do Mundo, banco dos mini jogos, economia;
  - publicar, rollback, backup, rotação de segredos, checklist de abertura e problemas comuns.
- **Achados ao escrever (não corrigidos, ficam como pendência):**
  - `PUBLIC_URL` e o `CAP_SERVER_URL` do APK ainda têm o domínio antigo como padrão; o workflow do APK não define `CAP_SERVER_URL`;
  - não há tela para editar `settings`; só a API de admin;
  - não confirmei se o Easypanel da conta permite escolher o alvo (`target`) do Dockerfile; se não permitir, o `Dockerfile` ganha uma seleção por *build arg*.
- **Decidido (dono), 18/12/2026:** o deploy usa o serviço `ilc` que já existe no projeto `gbptsaln` como web, mais `ilc-api`, `ilc-worker` e `ilc-postgres` novos nesse projeto; o WAHA é o do projeto `geral` (`geral_waha:3000`). Banco novo e vazio, sem reaproveitar o do app antigo.
- **Descoberto nas telas do Easypanel:** não há campo de alvo (`target`) do Dockerfile, só o **Arquivo**. Por isso entraram `Dockerfile.api` e `Dockerfile.worker` (cópias dos estágios `base`, `build` e do serviço) e um teste que impede que se afastem do `Dockerfile`; o `ilc` (web) segue com o `Dockerfile` normal. Guia e doc 04 corrigidos para os nomes reais (`gbptsaln_ilc-api` etc.).
- **Pendente:** confirmar o domínio; levar os arquivos por serviço para a `main` (hoje só estão na branch de trabalho); executar o deploy.

## 2026-12-18 — Deploy no ar e pergunta "Quer baixar o aplicativo?"

- **Deploy:** o dono publicou `ilc`, `ilc-api`, `ilc-worker` e `ilc-postgres` no Easypanel (projeto `gbptsaln`) e confirmou que funcionou. No caminho: a imagem só existe depois de **Implantar**; o domínio criado sozinho na API foi removido; um 405 no login vinha do nginx do `ilc`, que não repassava `/api/` à API, e o dono resolveu no Easypanel.
- **Pedido do dono:** perguntar na tela de login e na inicial se a pessoa quer baixar o app, sem perguntar a quem já instalou, seja APK ou PWA.
- **Feito:** folha "Quer baixar o aplicativo?" com APK, PWA ou instrução do iPhone conforme o aparelho; detecção de instalado (APK, PWA, `getInstalledRelatedApps`, marca local); "Agora não" por 7 dias; `related_applications` no manifest e `asset_statements` no APK; teste da regra (4 casos); conferido no navegador (Android, iPhone, PWA aberto, APK instalado, computador). Detalhe no doc 05, seção 5.
- **Pendente:** publicar o APK pelo workflow *Android APK* (a `main` ainda não tem `/downloads/version.json`, então no Android hoje só aparece a opção do PWA, quando o Chrome a oferece). Resolvido em 18/12/2026 (APK 2.0.0, entrada abaixo).

## 2026-12-18 — Quizzes e Academia; carreira do militar no mapa

- **Recebido do dono:** o documento *Sistema Nacional de Quizzes e Academia Nacional* (17/12/2026), guardado em `docs/referencias/` e resumido em [`12_QUIZZES_E_ACADEMIA.md`](12_QUIZZES_E_ACADEMIA.md).
- **Proposta do dono para o conflito:** carreira do militar com visão do mapa e serviços pela patente, serviços suaves e de risco (sorteio e depois mini jogo), internação ao falhar, comando de grupos a partir de sargento e árvore de habilidades. Registrada no doc 08, com os pontos abertos.
- **Conflito encontrado:** o Quiz da Escola entregue paga Đ sobre a Constituição; o documento põe a Constituição num quiz que paga aceleradores e cria um Quiz Diário de conhecimentos gerais que paga Đ. Fica para o dono decidir (doc 12, seção 6).
- **Roadmap:** itens novos nas Fases 4c e 7 e três decisões pendentes.
- **Decidido (dono), 18/12/2026:**
  - **seguir o PDF nos quizzes:** a Escola terá o Quiz Diário (conhecimentos gerais, Đ10 por acerto, teto Đ50) e o Quiz Constitucional, que é o quiz atual e passa a pagar aceleradores quando eles existirem;
  - **próxima frente:** quizzes + aceleradores proporcionais + construção com duração real no terreno;
  - **falha em serviço militar de risco:** só afastamento (internação), sem perder Đ nem XP.
- **Nada de código mudou nesta entrada.**

## 2026-12-18 — Quizzes da Escola, aceleradores e obras no terreno

- **Por quê:** decisões do dono do mesmo dia (seguir o PDF nos quizzes; próxima frente = quizzes + aceleradores + construção com duração real) e o pedido de seguir sem parar, documentando tudo.
- **Feito, em três partes:**
  1. **Quizzes** ([doc 10](10_MINI_JOGOS.md)):
     - **Quiz Diário** novo, com 42 perguntas reais de conhecimentos gerais, Đ10 por acerto e sem nota mínima;
     - o quiz antigo virou o **Quiz Constitucional**, que paga 1 acelerador universal por acerto;
     - cada um paga 1 partida por dia; as outras são **treino**, sem Đ nem acelerador, mas com renda complementar;
     - a Escola tem dois jogos (popup **Jogos**); o admin ganhou a aba do Quiz Diário;
     - o banco do Quiz Diário carrega sozinho na subida, inclusive em banco que já existia (conferido localmente).
  2. **Motor** ([doc 06](06_FASE2_MOTOR_RECOMPENSAS.md)): ganchos `dailyLimitSetting`, `rewardCents` e `accelerators`; `activity_sessions.practice`; `lockUserRewards` exportado.
  3. **Aceleradores e obras** ([doc 13](13_OBRAS_E_ACELERADORES.md)):
     - inventário `accelerator_entries`, append-only com trigger; parcela = 1/15 da duração; teto de 5 por obra;
     - `plot_builds` com 3 níveis (Đ500/6 h, Đ1.500/24 h, Đ4.000/72 h), custo para o Tesouro (motivo `construction`);
     - job `cnp.complete_builds` a cada minuto;
     - tela da obra no "Meu terreno", aba Aceleradores na Carteira, andaime e casa no mapa 3D.
- **Como foi conferido:**
  - testes core, api, shared e web;
  - navegador (Playwright com WebGL): as duas partidas de quiz, a carteira, começar a obra, acelerar, a conclusão forçada no banco local e a casa no mapa;
  - capturas em `docs/assets/fase5/`.
- **Ajustes vistos no navegador:**
  - a barra de progresso passou a medir sobre a duração original, para o acelerador aparecer como avanço;
  - o seletor de parcelas cortava o texto;
  - a linha "Construção" ficava em "Em obra" depois de a obra acabar, porque o mapa estava velho. Agora a tela da obra pede ao mapa para recarregar.
- **Onde:**
  - motor e API no commit `1a488d5`; telas e docs no commit seguinte;
  - migration `0010_quizzes_aceleradores_obras.sql`;
  - settings novos, todos `ilustrativo`: `rewards.quiz_daily_per_hit`, `limits.quiz_diario_per_day`, `limits.quiz_constitucional_per_day`, `accelerators.parcel_divisor`, `accelerators.max_parcels_per_project`, `cnp.build_levels`.
- **Deploy:** reimplantar `ilc-api`, `ilc-worker` e `ilc`. A migration 0010 roda na subida da API, e o banco do Quiz Diário entra sozinho.
- **Pendente (dono):** confirmar se o Quiz Diário fica dentro do teto diário geral; validar os valores das obras e dos aceleradores.

## 2026-12-18 — Teto próprio do Quiz Diário e tela de Configuração

- **Decidido (dono), 18/12/2026:**
  - o Quiz Diário tem **teto próprio** (Đ50) e **não conta** no teto diário geral;
  - os valores ilustrativos (obras, aceleradores e o resto) **ficam como estão**, para o admin configurar.
  - Em seguida o dono liberou seguir para a Fase 5, perguntando o que for preciso.
- **Feito:**
  - **Motor:**
    - fonte nova `quiz_diario` (`REWARD_SOURCES`) e setting `rewards.quiz_daily_cap` (Đ50, aprovado);
    - `OWN_CAP_SETTING` no `grantReward`: fonte com teto próprio só soma no próprio teto e fica fora do global;
    - `GET /minigames` traz `ownCapCents` e `ownCapLeftCents`;
    - a tela do jogo mostra "Ainda pode ganhar hoje neste quiz";
    - no painel de economia, a fonte aparece como "Quiz Diário".
  - **Configuração (admin)**, em `/admin/config`, com entrada no Perfil:
    - todos os `settings` por grupo, na unidade certa, com busca e status;
    - edição com motivo obrigatório e auditoria;
    - editor próprio dos níveis das obras.
  - **Validação** `validateSettingValue`, igual no cliente e no servidor (`SETTING_INVALID`). Antes, o servidor só conferia o tipo, e valores como divisor 0 ou níveis quebrados passavam.
  - **Seed:** passou a atualizar descrição e referência dos parâmetros que já existem, sem tocar em valor e status. Sem isso, a produção ficaria com textos velhos ("Entra no teto global").
  - Lista com `button.it` sem o fundo padrão do navegador (também melhora o Perfil).
- **Como foi conferido:**
  - testes novos: teto próprio com o teto global zerado (core), validação de 5 casos (api) e descrição restaurada pelo seed (db);
  - navegador: lista, edição em Đ (gravou 50 → 60 e a auditoria registrou o antes e o depois), níveis com erro em português, largura de 400 px sem estouro e início do Quiz Diário com o teto próprio;
  - capturas em `docs/assets/configuracao/`.
- **Onde:**
  - `packages/core/src/rewards.ts`;
  - `packages/shared/src/setting-rules.ts`, `settings.ts` (campo `unit`), `construction.ts` (mensagens);
  - `packages/db/src/seed-settings.ts`;
  - `apps/api/src/routes/admin.ts` e `activities.ts`;
  - `apps/web/src/screens/Settings.tsx`.
  - Sem migration: `source` é texto.
- **Deploy:** reimplantar `ilc-api`, `ilc-worker` e `ilc`.

---

## 2026-12-18 — Fase 5: Empresas (CNE) e Mercado Nacional

- **Decidido (dono), 18/12/2026**, com as opções recomendadas nas quatro perguntas:
  - a empresa fica num **lote novo comprado do Estado**;
  - a 1ª entrega tem **só a cadeia agrícola** (fazenda → moinho → padaria);
  - quem compra é a **população virtual**, pelo Mercado Nacional (o Tesouro paga, com demanda diária pelo tamanho da população);
  - o turno ativo é um **ciclo com tempo real**, com bônus de atividade e aceleradores de produção.
  - Depois, o dono pediu: "faça o PR e push na main após terminar".
- **Feito:**
  - regras e parâmetros (todos ilustrativos, editáveis na Configuração);
  - migration `0011` (empresas, estoque, ciclos, negociações com o Mercado);
  - domínio, API, job `cne.complete_runs` no worker;
  - modelos 3D de fazenda, moinho e padaria;
  - popup "Abrir empresa" no lote livre e "Empresa" no lote de empresa;
  - tela completa da empresa (Produção, Mercado, Dinheiro).
- **Como foi conferido:**
  - testes de shared, core e api;
  - navegador: abrir uma fazenda, ciclo com bônus, venda ao Mercado e a fazenda no mapa;
  - corrigido no teste: o botão "Tudo" do Mercado ficava desligado com o campo vazio.
- **Onde:** doc `14_EMPRESAS_E_MERCADO.md` (seção 4 tem tabelas, rotas, telas e capturas em `docs/assets/empresas/`).
- **Pendente:** mercado entre jogadores, funcionários, tributos, crescimento da população, outros setores, falência (doc 14, seção 3).
- **Deploy:** reimplantar `ilc-api`, `ilc-worker` e `ilc`. A migration `0011` roda ao subir a API.

---

## 2026-12-18 — APK 2.0.0 publicado no site

- **Pedido do dono:** publicar o APK e deixar disponível; o domínio continua `ilc.narrowconnect.com.br` (o mesmo padrão do `CAP_SERVER_URL`, sem mudança no workflow).
- **Feito:** workflow *Android APK* disparado na `main` (execução 50227129269, verde). Ele assinou o APK com a keystore e fez o commit `afd2b6d` com `apps/web/public/downloads/nacao-digital.apk` (versão 2.0.0, código 20000) e `version.json`.
- **Efeito:** depois de reimplantar o serviço `ilc`, o convite "Quer baixar o aplicativo?" passa a oferecer o APK no Android, e quem tem um APK mais antigo vê "Nova versão do app".
- **Próximas versões:** rodar o mesmo workflow na `main`; o `versionCode` sobe e o aviso de atualização aparece sozinho.

---

## 2026-12-18 — Fase 5: tributos das empresas (IC e ILE)

- **Pergunta do dono:** se a ideia de conflito (carreira militar) estava anotada. Sim: está no doc 08, seção "Carreira do militar", com os pontos abertos.
- **Decidido (dono), 18/12/2026**, com as opções recomendadas:
  - a próxima frente é **tributos e demonstrativo**;
  - o ILE é cobrado no **fechamento diário**;
  - o IC vale em **toda venda**, inclusive ao Mercado Nacional;
  - a carreira militar entra **depois da economia da Fase 5**.
- **Feito:**
  - IC retido em cada venda e devolvido ao Tesouro (`tax`);
  - ILE sobre o lucro do dia (vendas − IC − insumos), cobrado pelo job `cne.close_days`;
  - demonstrativo diário append-only (`company_statements`, migration `0012`);
  - reserva do ILE estimado no caixa: retirada e nível não podem usá-la (`TAX_RESERVE`);
  - aba **Contas** na empresa, recibo com IC no Mercado, reserva no Dinheiro;
  - painel de economia passou a mostrar as entradas do Tesouro.
- **Incidente evitado:** `tax.ic_bps` e `tax.ile_bps` já existiam no catálogo desde a Fase 1 e acabei repetindo as chaves; o teste do seed pegou. Ficou a definição original (descrição atualizada) e um teste novo que recusa chave repetida no catálogo.
- **Como foi conferido:** testes de shared, core e api; navegador com venda, reserva, aba Contas antes e depois do fechamento e o painel do Tesouro.
- **Onde:** doc `15_TRIBUTOS.md` (capturas em `docs/assets/tributos/`).
- **Pendente:** IR (com salários), IPI, isenções, compensação de prejuízo.
- **Deploy:** reimplantar `ilc-api`, `ilc-worker` e `ilc`. A migration `0012` roda ao subir a API.

---

## 2026-12-18 — Plano do que falta da Fase 5 e da Fase 6

- **Pedido do dono:** um `.md` com o que falta da Fase 5 e a Fase 6 completa, para que qualquer agente entenda e inicie o processo.
- **Feito:** `docs/16_PLANO_FASES_5_E_6.md`:
  - estado atual do código e receitas do repositório (setting, migration, domínio, job, rota, tela, teste);
  - Fase 5: 14 pacotes (F5-1 a F5-14) com regras, dados, API, worker, telas, settings, testes e aceite (funcionários, falência, IR, mercado entre jogadores, NPC recuando, população, setores, melhorias do terreno, IPI, SNOP, SNEE, simulador, aceleradores de área, Google no APK);
  - Fase 6: conceitos já decididos, modelo de dados, 4 fatias (núcleo, participação, governança, conteúdo), 11 pacotes (F6-1 a F6-11), primeira leva da árvore e critério de saída;
  - ordem e marcos, armadilhas já encontradas, perguntas ao dono (com opção recomendada) e checklist de entrega.
- **Correções no guia de trabalho:** o status de `settings` é `aprovado`, `ilustrativo` ou `pendente` (o texto citava `provisorio`); e não há PR aberto (#3, #4 e #5 estão encerrados).
- **Observação para a Fase 6:** não existem XP nem carreira científica no código (são da Fase 4). O plano entrega a pesquisa em fatias que não dependem deles e deixa ganchos prontos.
- **Pendente:** as perguntas da seção 7 do doc 16 são feitas ao dono quando cada pacote começar.

---

## 2026-12-19 — Fase 5, F5-1: funcionários NPC e folha de pagamento

- **Pedido do dono:** "continue da onde parou que estava implementando" (Fase 5). A Fase 5 não estava em nenhuma branch, então começou-se pelo F5-1 do doc 16.
- **Decisões (recomendadas do doc 16):** Q5.1 salário do NPC vai ao Tesouro; Q5.2 só NPC nesta fatia.
- **Feito:** tabela `company_staff` e coluna `salaries_cents` (migration 0013); settings `cne.max_staff_by_level`, `cne.staff_bonus_pct`, `jobs.reference_wages`; regras puras (`maxStaff`, `staffBonus`, salários em `dayResult`); `hireStaff`, `fireStaff`, `reactivateStaff` e folha dentro do `closeCompanyDays` (suspensão sem caixa, dias só com folha); rotas `POST /companies/:id/staff`, `/staff/:id/fire`, `/staff/:id/reactivate`; aba Equipe e linha Salários em Contas.
- **Por quê:** a empresa precisa de custo fixo e de uma saída de Đ para a população, sem criar Đ fora do BCD.
- **Como foi conferido:** testes de shared (27), core (38, com o novo de folha, suspensão e reativação), api (26), web, worker, typecheck, lint e prettier limpos; navegador com contratação, bônus de +10% e Contas.
- **Onde:** doc `14` seção 5; capturas em `docs/assets/equipe/`.
- **Pendente:** cidadão empregado e IR (F5-3), falência (F5-2), Central de Empregos, manutenção (Q5.6).
- **Deploy:** reimplantar `ilc-api`, `ilc-worker` e `ilc` (a migration 0013 roda ao subir a API).

---

## 2026-12-19 — Fase 5, F5-2: falência e recuperação

- **Pedido do dono:** "pode ir seguindo até chegar na próxima fase".
- **Feito:** `companies.status = 'recuperacao'`, contador de insolvência e prazo; `company_events` só inserção (migration 0014); settings `bankruptcy.grace_days` (7), `bankruptcy.recovery_days` (14) e `bankruptcy.liquidation_discount_pct` (30), todos `ilustrativo`; transições no `cne.close_days`; liquidação (estoque com deságio, caixa ao dono, lote livre); bloqueio de contratar, subir de nível e retirar em recuperação; faixa e histórico nas telas.
- **Por quê:** é parte do critério de saída da Fase 5 e dá custo real à folha, sem punição cívica.
- **Como foi conferido:** core 40 testes (transição completa, liquidação, lote reaberto, limite, regularização, evento imutável, ledger); navegador com a faixa e o histórico.
- **Onde:** doc `14` seção 6; capturas em `docs/assets/falencia/`.
- **Deploy:** reimplantar API, worker e site; a migration 0014 roda ao subir a API.

---

## 2026-12-19 — Fase 5, F5-4: mercado entre jogadores

- **Feito:** tabelas `market_orders` e `market_trades` (só inserção), migration 0015; `reserva` no estoque; settings `market.product_categories`, `market.price_band_pct`, `market.max_open_orders`, `market.ref_window_trades`; `placeOrder`, `cancelOrder`, `marketBook` e `productReference` em `packages/core/src/market.ts`; rotas do livro; seção na aba Mercado. As negociações entram no demonstrativo e no ILE.
- **Decisão técnica:** preço de referência calculado na leitura, a partir das negociações (sem job), por ser reproduzível e mais simples.
- **Como foi conferido:** core 41 testes (casamento parcial e total, auto-negociação, IC, trava de estoque e de caixa, faixa regulada, fechamento com as duas pontas, imutabilidade, ledger); navegador com o livro e o envio de ordem.
- **Onde:** doc `14` seção 7; capturas em `docs/assets/mercado-jogadores/`.
- **Deploy:** reimplantar API, worker e site; a migration 0015 roda ao subir a API.

---

## 2026-12-19 — Fase 5, F5-5: oferta do Mercado Nacional que recua

- **Feito:** a oferta diária NPC passa a ser `max(piso, base − produção dos jogadores nos 7 dias × recuo/1000)`; settings `market.npc_supply_decay_per_1000` (500) e `market.npc_supply_floor_pct` (20), `ilustrativo`; função pura `npcSupply`, `playerProduction7d`, `npcSupplyToday`.
- **Como foi conferido:** shared 28 testes (curva e piso) e core 42 (a oferta de 19/12 já recua pela produção de 18/12 e respeita o piso).
- **Onde:** doc `14` seção 8.

---

## 2026-12-19 — Fase 5, F5-6: população virtual

- **Feito:** `population_days` só inserção (migration 0016), job `pop.daily`, `populationDaily` e `populationReport`; settings `pop.growth_bps_per_year` (200), `pop.days_per_year` (4) e `pop.active_share_pct` (60), todos `ilustrativo`; a demanda do Mercado usa a população do dia; contratar respeita a mão de obra (`NO_LABOR`); painel de população na Economia.
- **Como foi conferido:** shared 30 e core 44 testes (4 dias = +2%, idempotência, recuperação de dias, demanda proporcional, teto de empregos, imutabilidade); navegador no painel do admin.
- **Onde:** doc `14` seção 9.
- **Deploy:** reimplantar API, worker e site; a migration 0016 roda ao subir a API e o worker grava o primeiro dia ao iniciar.

---

## 2026-12-19 — Fase 5, F5-14: login nativo com Google no APK e erro de conexão do APK

- **Pedido do dono:** os comandos para gerar o APK do F5-14; o APK mostrou `net::ERR_CONNECTION_ABORTED` em `https://ilc.narrowconnect.com.br/`.
- **Diagnóstico do erro:** o APK é uma janela para o site (`server.url`). A conexão foi derrubada pelo servidor do domínio (serviço `ilc` parado ou sem implantar, DNS ou HTTPS fora do ar). Não foi possível testar o domínio daqui (a rede da sessão não permite o host). Orientação adicionada à tabela de problemas do doc 11.
- **Feito:** plugin `@capgo/capacitor-social-login` (Capacitor 8), botão nativo "Continuar com Google" no APK, `cap sync android` e `version` 2.1.0 (versionCode 21000). A API não mudou.
- **Pendente (dono):** criar o cliente OAuth Android (pacote `com.ilc.cidadao` e SHA-1), disparar o workflow *Android APK*, fazer deploy do `ilc` e testar no aparelho. Passo a passo e comandos no doc 11, seção 9. Não testado em aparelho: o build do Gradle será conferido pelo próprio workflow.

---

## 2026-12-19 — Fase 5, F5-7: segunda leva de setores

- **Decisão (recomendada, Q5.3):** Extrativista (madeira, minério de ferro) e Industrial (tábua, aço).
- **Feito:** 4 atividades e 4 produtos novos; defaults de receita, preço, demanda, oferta, categoria e salário; migration 0017 que mescla as chaves nas configurações já gravadas (sem sobrescrever o que o admin editou); 4 modelos 3D e ícones.
- **Como foi conferido:** core 45 testes (madeireira → livro → serraria → tábua vendida ao Mercado; aço recusa preço fora da faixa), api 26; navegador na tela da siderúrgica.
- **Onde:** doc `14` seção 10; captura em `docs/assets/setores/`.
- **Deploy:** reimplantar API, worker e site; a migration 0017 roda ao subir a API.

## 2026-12-19 — Fase 5, F5-8: obras que consomem materiais

- **Decisão (recomendada):** o nível 1 continua só em Đ; níveis 2 e 3 pedem tábua e aço do estoque das empresas do dono, consumo automático.
- **Feito:** `materials` em `cnp.build_levels`, motivo de estoque `obra`, `consumeMaterials` em `startBuild`, `MATERIALS_MISSING`, tela do terreno com o custo em produtos, campo de materiais no admin, migration 0018.
- **Como foi conferido:** core 46 testes, api 26; typecheck, lint, prettier e build limpos; tela vista no navegador.
- **Onde:** doc `14` seção 11, doc `16` (F5-8 ✅).
- **Pendente:** deploy (a migration 0018 roda ao subir a API).

## 2026-12-19 — Fase 5, F5-9: IPI mensal

- **Decisão (recomendada):** 0,5% ao mês sobre o valor de referência; primeira residência isenta; sem saldo cobra o que houver, registra a pendência e nunca confisca.
- **Feito:** tabela `property_tax_statements` (migration 0019, só inserção), `closePropertyTaxMonths` e `myPropertyTax` no core, job `tax.monthly_ipi`, `GET /wallet/property-tax`, bloco de IPI na Carteira → Patrimônio.
- **Como foi conferido:** core 49 testes; tela vista no navegador.
- **Onde:** doc `15` seção 4; doc `16` (F5-9 ✅).
- **Deploy:** reimplantar API, worker e site (migrations 0018 e 0019).

## 2026-12-19 — Fase 5, F5-10: orçamento público e Portal da Transparência

- **Decisão (recomendada):** 10 ministérios com saúde e educação incluídas; distribuição manual do saldo do Tesouro; despesa paga a empresa contratada; despesa grande exige outro administrador; licitações ficam para a Fase 6.
- **Feito:** contas institucionais por ministério, `budget.allocation_bps` e `budget.large_expense_cents`, migration 0020, `packages/core/src/budget.ts`, rotas `/budget` e `/admin/budget/*`, tela Governo (Ministérios, Despesas, Administração).
- **Como foi conferido:** shared 33, core 53 testes; tela vista no navegador.
- **Onde:** doc `17`; doc `16` (F5-10 ✅).
- **Deploy:** reimplantar API, worker e site (migrations 0018, 0019 e 0020).

## 2026-12-19 — Fase 5, F5-11: estabilidade econômica e eventos

- **Decisão (recomendada):** inflação pela cesta de referência (`snee.basket`), sobre o retrato mais antigo dos últimos 30 dias; eventos como modificadores temporários do preço do Mercado Nacional; medidas pré-autorizadas ficam para a Homologação.
- **Feito:** `econ_snapshots` e `econ_events` (migration 0021), `packages/core/src/snee.ts` e `econ-events.ts`, job `econ.snapshot`, `GET /economy/status`, `/admin/snee*`, selo "Economia" no Governo e painel de estabilidade em Economia.
- **Como foi conferido:** core 56 testes; telas vistas no navegador.
- **Onde:** doc `18`; doc `16` (F5-11 ✅).
- **Deploy:** reimplantar API, worker e site (migrations 0018 a 0021).

## 2026-12-19 — Fase 5, F5-12: simulador de economia offline

- **Decisão (recomendada):** pacote `scripts/sim` no workspace, banco temporário, funções de domínio reais, bots por perfil, relógio simulado; renda de atividades modelada como recompensa diária.
- **Feito:** `pnpm sim --days N --bots N [--seed N] [--out pasta]`, CSV e JSON por execução, verificação diária do ledger, do Tesouro e dos saldos.
- **Resultado:** 30 dias com 200 bots sem violar invariante; a inflação da cesta fica em 0% enquanto a circulação sobe 268% e o PIB é limitado pela cota do Mercado. Detalhes e recomendações no doc `19`.
- **Pendente (dono):** aprovar ou ajustar os valores (Q5.5), à luz do relatório.

## 2026-12-19 — Fase 6, Fatia A: núcleo da pesquisa (F6-1 a F6-6, F6-8)

- **Decisão (recomendadas do doc 16):** admin inicia os projetos; financiamento pelo Tesouro via `ministry:ciencia`; instalações do Estado criadas pelo admin (sem 3D ainda); só Đ no custo; cancelamento na fila devolve 100%; PP passivo dividido igualmente; sem aceleradores em pesquisa militar/estratégica.
- **Feito:** shared `research.ts` (árvore, validação, 11 tecnologias), settings `research.*`, tabelas e migration 0022, `packages/core/src/research.ts`, efeitos ligados às empresas, rotas, job `research.tick`, aba Ciência em Governo, testes (shared 37, core 61, api 26).
- **Onde:** doc `20`; doc `16` (F6-1…F6-6, F6-8 ✅).
- **Pendente:** F6-7, F6-2, F6-9, F6-11; o dono precisa distribuir orçamento ao ministério de C&T.
- **Deploy:** reimplantar API, worker e site (migration 0022).

## 2026-12-19 — Prédios 3D da pesquisa e revisão de responsividade

- **Pedido do dono:** criar o prédio 3D e revisar a rolagem lateral no APK e no celular.
- **Feito:** tipos `universidade` e `laboratorio` no catálogo do Mundo e modelos 3D em código (F6-2 ✅). Rolagem lateral corrigida: Carteira e Governo estouravam a 320 px (grades sem `min-width:0`, valor grande sem limite, 4 abas); agora a página não rola na horizontal e as abas rolam sozinhas.
- **Como foi conferido:** script Playwright mede `scrollWidth` de 9 telas a 320 e 360 px; capturas do Mundo.
- **Onde:** doc `20` (seções 1 e 5); `ui.css`, `models.ts`, `world.ts`.

## 2026-12-19 — Fase 6, F6-7: PP ativo (Análise de Dados)

- **Decisão (recomendada, Q6.3):** Đ do cientista com teto próprio (`research.reward_cap`); XP fica como gancho.
- **Feito:** atividade `pesquisa.analise`, `contributeResearch`, `activePpToday`, rotas `GET /research/active` e `POST /research/sessions/:id/finish`, fonte `research`, 5 settings novos (`ilustrativo`), card Contribuir na aba Ciência, 3 testes novos (core 64).
- **Onde:** doc `20` (seção 1b); doc `16` (F6-7 ✅).
- **Pendente:** F6-9 (SNPP, Fase 4), F6-11 (conteúdo e simulação); aprovar os valores `research.*`.

## 2026-12-19 — Fase 6, F6-11: árvore completa e calibragem pela simulação

- **Feito:** 25 tecnologias novas (36 no total, 9 áreas); o simulador ganhou a pesquisa (instalações, admin que financia e inicia, bots que jogam a Análise de Dados). A primeira rodada mostrou PP passivo enchendo a meta em horas e PP ativo irrelevante ou explosivo; calibrei `research.pp_per_hour` (12 e 8) e criei `research.active_pp_project_daily_cap` (250).
- **Resultado (60 dias, 200 bots):** 11 tecnologias, PP ativo ~35%, Đ15.900 investidos, Đ10.072 pagos a cientistas, sem invariante violada.
- **Onde:** docs `19` (5b) e `20` (1c); doc `16` (F6-11 ✅).
- **Pendente (dono):** aprovar o ritmo e os valores `research.*`. F6-9 (SNPP) segue dependendo da Fase 4.

## 2026-12-19 — Fase 4c (primeira fatia): carreiras e XP

- **Pedido do dono:** seguir para a Fase 4 (carreiras e XP) e, depois, publicar na `main`.
- **Decisão (escopo):** a fatia entrega o ciclo escolha → admissão → XP → exame → promoção para 5 carreiras civis; missões, Biblioteca, Copa, homologação (4a), SARC/SIFT/SRR/SRMC (4b) e SNPP (4d) ficam para as próximas fatias. Promoção automática quando os critérios fecham (o admin só edita regras e perguntas).
- **Feito:** shared `careers.ts` e banco de 60 perguntas, 11 settings novos, migration 0023, `packages/core/src/careers.ts`, gancho `onFinish` no motor de atividades, XP de trabalho na Análise de Dados, rotas `/careers`, tela `/carreiras`, 7 testes novos (core 71).
- **Onde:** doc `21`; docs `03`, `16` (F5-13 parcial), `CLAUDE.md`, README.
- **Pendente:** ver doc 21, seção 4. Aprovação dos valores `careers.*` e `xp.*` pelo dono.
- **Deploy:** reimplantar API, worker e site (migration 0023).

## 2026-12-19 — Fase 4c (2ª fatia): Biblioteca e missões profissionais

- **Pedido do dono:** seguir com a Biblioteca, as missões e as próximas etapas; ao final, um .md geral e um .docx do estado do aplicativo.
- **Feito:** Biblioteca (XP uma vez por conteúdo, só pela conclusão, com tempo mínimo e teto diário próprio), 6 tipos de missão diária conferidas no banco, missões como critério de promoção (`PROMO_MISSIONS`), migration 0024, rotas, telas Biblioteca e Missões, 2 testes novos (core 73).
- **Onde:** doc `21`.
- **Pendente:** projetos nacionais (SNPP), Copa, admin visual do conteúdo, revisão do conteúdo. Fases 4a/4b/4d e Fase 7 seguem não iniciadas.

## 2026-12-19 — Fase 4d: SNPP (participação popular)

- **Pedido do dono:** seguir a ordem oferecida: SNPP, depois 4b (advertências e recursos) e depois a homologação.
- **Feito:** ciclos de votação em duas etapas (aprovar por maioria simples dos válidos; priorizar por contagem de Borda), voto secreto (participação separada de cédulas sem `user_id` nem horário, ambas só inserção), análises técnica, jurídica e orçamentária obrigatórias, matérias reservadas e pesquisas não civis barradas, resultado só depois de fechar a etapa, fila de execução que inicia as pesquisas na ordem de prioridade, trava opcional `snpp.require_vote_civil`, job `snpp.close`, aba **Votação** em Governo. Migration 0025, 4 settings, 6 testes novos (core 79).
- **Onde:** doc `23`; docs `03`, `16` (F6-9 parcial), `22`, `CLAUDE.md`, README.
- **Pendente:** ver doc 23, seção 6. Valores `snpp.*` são ilustrativos; o dono decide se liga a trava da pesquisa civil.
- **Deploy:** reimplantar API, worker e site (migration 0025).

## 2026-12-19 — Fase 4b (1ª fatia): SARC e SRR, justiça cívica

- **Pedido do dono:** seguir a ordem oferecida; depois do SNPP, a 4b (advertências e recursos).
- **Feito:** ILC de 0 a 100 calculado de movimentos imutáveis; casos do SARC com catálogo de infrações, prova, notificação, defesa e decisão fundamentada de um admin; três advertências equivalentes antes da penalidade (categoria V direta); recursos do SRR com prazos 15/30 dias, novas provas a qualquer tempo, efeito suspensivo, julgador diferente de quem abriu e decidiu, resultados (deferido, parcial, indeferido, reaberto); PNR no job `civic.rehab`; tela `/justica`. Migration 0026, 8 settings `civic.*`, 8 testes novos (core 87).
- **Decisão (escopo):** SIFT (ICF) e SRMC (PMC) ficam para as próximas fatias da 4b. O ILC não afeta nenhuma outra regra (decisão de manter os indicadores independentes, como no doc 01).
- **Onde:** doc `24`; docs `03`, `22`, `CLAUDE.md`, README.
- **Pendente:** ver doc 24, seção 7. O dono aprova os valores `civic.*`. Para julgar recurso são necessários pelo menos 2 admins além de quem abre e decide.
- **Deploy:** reimplantar API, worker e site (migration 0026).

## 2026-12-19 — Fase 4a: Homologação e indicações ao SRMC

- **Pedido do dono:** seguir a ordem oferecida: SNPP, 4b e, por fim, a homologação.
- **Feito:** fila única `/homologacao` (despesas, indicações de mérito e aviso dos recursos do SRR); indicação automática dos maiores contribuintes de PP ativo quando uma tecnologia desbloqueia (F6-9, 2ª parte), sempre `pendente`, com decisão motivada, auditoria e impedimento de homologar o próprio mérito. Migration 0027, 2 settings `research.nominee*`, 2 testes novos (core 89).
- **Decisão (escopo):** homologar **não concede PMC** (o SRMC ainda não existe); promoções de carreira continuam automáticas por regra, fora da fila. Escolha minha, registrada para o dono revisar.
- **Onde:** doc `25`; docs `03`, `16` (F6-9), `22`, `CLAUDE.md`, README.
- **Pendente:** ver doc 25, seção 4 (SRMC, mais origens na fila, contador de pendências).
- **Deploy:** reimplantar API, worker e site (migration 0027).

## 2026-12-19 — Fase 4b (fechamento): SIFT (ICF) e SRMC (PMC)

- **Pedido do dono:** fechar a 4b, abrir o PR com testes e validação para ele mesclar depois.
- **Feito:** ICF como segundo indicador sobre a máquina de casos do SARC (classes A–E, tratamento por classe, catálogo fiscal, penalidade sem advertência prévia); SRMC com PMC por indicação homologada (pesquisa e cidadãos), categorias, graus I–VI, certificado e tabela imutável; Homologação passa a escolher a categoria; telas `/justica` e `/homologacao` atualizadas. Migration 0028, 3 settings novos, 3 testes novos (core 92).
- **Decisão (escopo):** casos fiscais continuam abertos por admin (sem detecção automática); ICF por pessoa, não por empresa. Registrado para o dono revisar. Mudança de rumo: a Homologação agora concede o PMC (antes só registrava).
- **Onde:** doc `26`; docs `03`, `24`, `25`, `22`, `CLAUDE.md`, README.
- **Deploy:** reimplantar API, worker e site (migrations 0025 a 0028).

## 2026-12-20 — Navegação nova e "Para você hoje"

- **Pedido do dono:** reduzir a dificuldade de achar informação. Menu escolhido: Início, Mundo, Conflito, Governo, Cidadão, mais um botão **Mais** para Carteira, Jogos etc.
- **Feito:** `GET /today` (votação, defesa, missão, homologação) com contadores no menu; bloco "Para você hoje" no Início; telas Cidadão e Conflito (em breve); folha Mais; Governo abre a aba Votação por `#votacao`; Perfil enxugado.
- **Onde:** doc `27`; `CLAUDE.md`, README, docs `03` e `22`.
- **Pendente:** Feed (Fase 3), Conflito real (Fase 7), notificações ativas.
- **Deploy:** reimplantar API e site (sem migration).

## 2026-12-20 — Decisão: Início vira Feed e cidadãos postam

- **Decisão do dono:** o Início será um pseudo Instagram do governo; a postagem dos cidadãos está liberada.
- **Feito:** só documentação (roadmap Fase 3 e doc 27). Nenhum código.
- **Pendente:** política de moderação, limites e se postar conta como atividade (doc 03, Fase 3).

## 2026-12-20 — Fase 3, 1ª fatia: Feed dos cidadãos

- **Pedido do dono:** liberar posts de cidadãos no Início, no estilo Instagram, com as sugestões de moderação aprovadas (denúncia pode virar caso no SARC; postar não conta como atividade; limite diário configurável; stories ficam para depois).
- **Feito:** posts com imagem, curtidas, comentários, denúncia, ocultação preventiva e fila de moderação (`/moderacao`); Início reorganizado (saldo e meta foram para o Cidadão); migration 0029; 3 settings `feed.*`.
- **Onde:** doc `28`; docs `03`, `22`, `27`, `CLAUDE.md`, README.
- **Pendente:** stories, posts oficiais por ministério no mesmo fluxo, perfil público, notificações (doc 28, seção 4). O dono aprova os valores `feed.*`.
- **Deploy:** reimplantar API e site (migration 0029 roda na subida da API).

## 2026-12-20 — Feed, 2ª fatia: stories, oficiais, perfil, avisos e filtro

- **Pedido do dono:** terminar o que faltava do Feed (stories, posts oficiais por ministério, perfil público, notificações e filtro de conteúdo).
- **Feito:** stories de 24 h; publicação oficial por ministério com selo; perfil público `/c/<id>`; sino de avisos (curtida e comentário); filtro `feed.blocked_words`; story denunciável na mesma fila; migration 0030; 3 settings novos.
- **Onde:** doc `28` (seções 4 e 5), `03`, `22`, `CLAUDE.md`, README.
- **Pendente:** push nativo, seguir pessoas, lista inicial de termos (o dono define), aprovar valores `feed.*`.
- **Deploy:** reimplantar API e site (migration 0030).

## 2026-12-20 — Feed no estilo Instagram: botão +, modal de criação e molduras sem corte

- **Pedido do dono:** publicar e pré-visualizar posts e stories bem próximos do Instagram; imagem em 4:3, 1:1 ou 16:9 (stories 16:9) sem cortar; trocar o bloco de digitar por um botão **+** (popover/modal).
- **Feito:** popover + (Publicação/Story); compositor em tela cheia com pré-visualização; moldura sem corte com fundo desfocado; proporção gravada por item (migration 0031); visualizador de stories em tela cheia com progresso e toque lateral; legenda opcional com foto.
- **Onde:** doc `28` (seção 5), `CLAUDE.md`.
- **Pendente:** recorte opcional, carrossel, push nativo (doc 28, seção 6).
- **Deploy:** reimplantar API e site (migration 0031).

---

## 2026-12-21 — Guia de modelos 3D (glTF) e otimização

- **Pedido do dono:** um `.md` de como os arquivos 3D podem ser adicionados no código para otimizar.
- **Feito:** `docs/29_MODELOS_3D.md`: como o Mundo desenha hoje (cor por vértice, um material, merge por bloco), orçamento de triângulos, exportação do Blender (escala, origem, `.glb` com meshopt), carregador sugerido e roteiro de entrada.
- **Pendente:** o carregador de glTF ainda não existe no código (esboço na seção 5); escolher o prédio piloto.

---

## 2026-12-21 — Guia para integrar o modelo 3D dos guardinhas no Conflito

- **Pedido do dono:** um `.md` para integrar um modelo 3D que ele criou, para usar como guardinhas no modo de jogo Conflito (ainda não implementado).
- **Feito:** `docs/30_MODELO_GUARDA_CONFLITO.md`: o guardinha como miniatura de infantaria do mapa de guerra (doc 08), requisitos do arquivo, cor da nação por instância, `InstancedMesh`, movimento decidido pelo servidor, nível de detalhe e roteiro de entrada.
- **Pendente:** o dono enviar o modelo e responder às perguntas da seção 9; o código (carregador, página de teste, mapa de guerra) não existe e depende da Fase 7.

---

## 2026-12-22 — Copa de Inteligência, projetos nacionais e conteúdo das carreiras (fecha a Fase 4c)

- **Pedido do dono:** seguir para as etapas que faltam dentro do aplicativo. O modelo 3D dos soldados chega depois.
- **Feito:**
  - Copa Nacional de Inteligência: prova única, classificação, homologação, prêmio e Hall (doc 31);
  - projetos nacionais: meta coletiva com o trabalho das carreiras, 100 XP e vínculo com o SNPP (doc 32);
  - tela `/admin/carreiras` para criar, editar e desativar perguntas das provas e conteúdos da Biblioteca, com auditoria do antes e do depois;
  - correção: a API da Homologação descartava a categoria escolhida pelo admin nas indicações de mérito, o que impedia homologar as de pesquisa.
- **Decisões tomadas na entrega (o dono pode mudar):** admins jogam a Copa fora da classificação; o gabarito só aparece no fim da edição; contribuir com um projeto exige missão cumprida no dia.
- **Pendente:** o dono aprovar os valores `copa.*` e `projects.min_contributions`; revisão do conteúdo por especialistas.
- **Deploy:** reimplantar API, worker e site (migration 0032). Depois, carregar o banco inicial e abrir a 1ª edição (doc 31, seção 5).

---

## 2026-12-22 — Seguir pessoas no Feed

- **Pedido do dono:** continuar o que falta dentro do aplicativo.
- **Feito:** botão Seguir no perfil público, contadores, abas Para todos e Seguindo no Início e aviso de novo seguidor (doc 28, seção 6).
- **Decisão tomada na entrega:** a lista de quem segue quem não é pública, só os números.
- **Pendente:** push nativo, recorte e carrossel de fotos.
- **Deploy:** reimplantar API e site (migration 0033).

---

## 2026-12-22 — Conflito: mapa de guerra, comando e carreira militar (Fase 7, 1ª fatia)

- **Pedido do dono:** seguir para o próximo passo, avançar em tudo que for possível e usar um modelo de soldado provisório, que será trocado depois. Durante a entrega, perguntou se a patente aumenta o controle e as tarefas (sim, doc 33, seção 2) e pediu um print do mapa (enviado).
- **Feito:**
  - mapa 3D de 27 províncias e 6 nações, com tropas, marchas e batalhas;
  - motor de combate em ciclos, com bots nas mesmas regras e justiça para quem está offline;
  - carreira militar (Soldado a General): serviços, visão e comando crescem com a patente;
  - serviços suaves e de risco, desafio de rota e hospital sem perda de Đ nem XP;
  - as perguntas e a Biblioteca de uma carreira nova agora entram também em banco que já tinha as outras.
- **Decisões tomadas na entrega (o dono pode mudar):** doc 33, seção 7.
- **Pendente:** o modelo 3D do dono; aprovar os valores `war.*`; o que falta da Fase 7 (doc 33, seção 8).
- **Deploy:** reimplantar API, worker e site (migration 0034). A guerra entre bots começa quando o worker novo sobe.

---

## 2026-12-22 — Evolução militar e plano de fidelização

- **Pedido do dono:** árvore de habilidades com um ícone para cada item, fluxo de uso mais simples, mais coisas interessantes no Conflito e um plano para o jogo fidelizar com evoluções constantes.
- **Feito no Conflito (doc 33, seção 5):** cartão de próximo passo, árvore com 12 habilidades e ícones próprios, sequência de dias, operação da semana, 9 medalhas, celebração com "Fazer de novo" e aba Evolução. O diário deixou de publicar treinos e obras das outras nações.
- **Plano:** `docs/34_PLANO_FIDELIZACAO.md`, em 8 etapas. É proposta.
- **Pendente:** o dono escolher a ordem e responder às três perguntas do doc 34, seção 6; aprovar `war.progress`.
- **Deploy:** reimplantar API, worker e site (migration 0035).

---

## 2026-12-22 — Ícones que se explicam e confirmação com detalhes

- **Pedido do dono:** reduzir texto com iconografia, toque longo que explica e uma janela com detalhe e confirmação.
- **Feito:** peças `Act`, `Stat` e `useHold` (`apps/web/src/ui/Hint.tsx`); Conflito inteiro refeito com elas; menu de baixo e folha Mais explicam ao segurar (doc 27).
- **Decisão tomada na entrega:** ações simples continuam em um toque; só as que têm consequência pedem confirmação.
- **Pendente:** levar o padrão para Mundo, Empresa, Carreiras, Governo e Carteira.
- **Deploy:** só o site.

---

## 2026-12-22 — Plano do dia, primeiros passos e próximo passo no app inteiro

- **Pedido do dono:** push na `main` (feito, até `bbb9224`) e seguir com as recomendações do doc 34.
- **Decisões do dono:** ordem das etapas; plano do dia paga acelerador; temporadas recomeçam o mapa e mantêm patente, habilidades e medalhas.
- **Feito:** etapas 1 a 3 (doc 34, seção 7), com o painel de quantos cidadãos voltam.
- **Pendente:** aprovar `plan.rules`; etapas 4 a 8; ícones que se explicam nas outras telas.
- **Deploy:** reimplantar API, worker e site (migration 0036).

---

## 2026-12-22 — Ícones que se explicam no app inteiro e habilidades das carreiras civis

- **Pedido do dono:** push na `main` (feito, até `5b57854`) e seguir para as próximas etapas.
- **Ícones:** Mundo, Empresa, Obra, Carreiras, Governo e Carteira trocaram texto por ícone com número. Segurar explica; ação que gasta ou não se desfaz pede confirmação com os valores; ação bloqueada diz o motivo. Não há mais `confirm()` do navegador.
- **Carteira:** a aba Certificados passou a mostrar os certificados do SRMC, que já existiam. Saiu o campo "Impostos · mês", que mostrava sempre zero.
- **Empresa:** o bônus e o tempo de ciclo mostrados agora incluem as pesquisas da nação; antes só o servidor os aplicava.
- **Habilidades civis:** 30 habilidades em 5 carreiras (doc 34, seção 8).
- **Pendente:** aprovar `careers.skills`; etapas 5 a 8.
- **Deploy:** reimplantar API, worker e site (migrations 0036 e 0037).

---

## 2026-12-22 — Medalhas no perfil e no Feed

- **Feito:** etapa 5 do doc 34 (seção 9): 24 medalhas, tela `/medalhas`, publicação de uma conquista no Feed e vitrine no perfil público, com permissão da pessoa.
- **Pendente:** etapas 6 (esquadrões), 7 (avisos no celular) e 8 (temporadas).
- **Deploy:** reimplantar API, worker e site (migrations 0036 a 0038).

---

## 2026-12-22 — Esquadrões

- **Pedido do dono:** push na `main` (feito, até `3821553`) e seguir.
- **Feito:** etapa 6 do doc 34 (seção 10): grupos de até 10 pessoas, meta semanal de dias completos, prêmio em acelerador, convite por código e a medalha Espírito de equipe.
- **Pendente:** aprovar `squads.rules`; etapas 7 (avisos no celular) e 8 (temporadas).
- **Deploy:** reimplantar API, worker e site (migration 0039).

---

## 2026-12-22 — Feed mais limpo, câmera, textos na foto e menções

- **Pedido do dono:** Feed com mais cara de Instagram e mais limpo, janelas melhores, câmera além da galeria, edição com textos e menções.
- **Feito:** doc 28, seção 7. As janelas melhoraram no app inteiro, porque todas usam a mesma peça.
- **Decisões tomadas na entrega (o dono pode mudar):** a faixa de pendências e os comunicados saíram do Início e abrem na linha do plano do dia; citar quem você não segue exige o apelido completo.
- **Pendente:** gerar APK novo para a câmera; testar a câmera num celular de verdade.
- **Deploy:** reimplantar API, worker e site (migrations 0039 e 0040).

---

## 2026-12-22 — Push na `main` e versão 2.1.3 do APK

- **Pedido do dono:** push na `main` (feito, até `4fc36bb`), subir a versão e gerar o APK novo.
- **Feito:** versão 2.1.3. O APK novo declara o uso da câmera no `AndroidManifest.xml`, para "Câmera" abrir direto em Android 11 ou mais recente (doc 28, seção 7).
- **APK 2.1.3 gerado e publicado** na `main` (`482eae7`), com a mesma assinatura do anterior.
- **Problema achado:** cada APK levava o anterior dentro, por isso foi de 28 para 35 MB. Corrigido no `android-apk.yml`; o próximo deve ficar perto de 8 MB. O 2.1.3 funciona normalmente, só é maior.
- **Pendente:** reimplantar API, worker e site; testar a câmera num celular de verdade.

---

## 2026-12-23 — Miniaturas do Conflito a partir do modelo do dono

- **Pedido do dono:** usar o `clone_commander.blend` nos modelos 3D, com variações e a otimização necessária.
- **Feito:** três patentes (recruta, veterano, comandante) em três poses (parado, marcha, combate) e um tripulante nos veículos, no lugar do soldado provisório. Doc 30, seção 0.
- **Como:** `scripts/modelos/tropas.py` lê o `.blend` e gera `tropas.glb`. Rodou no ambiente de desenvolvimento, sem usar o PC do dono.
- **Decisões tomadas na entrega (o dono pode mudar):** capacete próprio no lugar do de Star Wars, pela regra de arte original; capa só para a tropa que o jogador comanda; estrela de veterania dá as ombreiras e o dourado.
- **Pendente:** medir a fluidez num celular; o dono guardar o `.blend`, que não está no repositório.

---

## 2026-12-23 — App se atualiza por dentro, download pelo site e APK menor (2.1.4)

- **Pedido do dono:** push na `main`, validar a otimização do APK e permitir baixar o APK dentro do app, quando houver atualização, e ao acessar o site.
- **Problema achado:** o botão "Baixar APK" que já existia **não funcionava dentro do app**, porque a janela do Android ignora downloads.
- **Feito:** atualizador nativo, download no login e no menu Mais, e oferta de atualizar para quem abre o site com um app antigo. Detalhes no doc 11, seção 9.
- **Otimização:** saíram do APK a cópia do site e o APK anterior; as telas de abertura viraram WebP.
- **Medido no APK publicado:** 5,8 MB, contra 35,4 MB do 2.1.3, com a mesma assinatura. O tamanho e o SHA-256 do arquivo batem com o `version.json`.
- **Pendente:** testar a atualização num celular de verdade. O primeiro teste completo do atualizador só acontece na passagem da 2.1.4 para a versão seguinte.

---

## 23/12/2026 (proposta de layout refinado, aguardando validação)

**Pedido do dono:** versão refinada do layout do app todo no Claude Design, usando a taste skill, para validar antes de mexer no código.

**Entregue:** [Nação Digital: layout refinado do app](https://claude.ai/artifact/LnAnWKH8HxK6yYPqqfNEEZ), com 42 telas ligadas entre si e uma prancha com a base visual (cores, letras, botões). **Nada mudou no código do app.**

**O que a proposta muda:**

- dourado só na ação principal e no que é do cidadão (hoje aparece em quase tudo);
- fim da caixa dentro de caixa: listas ficam soltas no fundo;
- fotos do próprio Mundo 3D e do mapa do Conflito no lugar de telas só com texto;
- uma família de letra, a Archivo: larga nos títulos, estreita nos números;
- textos mais curtos;
- orçamento como barra de proporção; árvore de habilidades em três colunas.

**O que fica igual:** menu, caminhos, logo, tema escuro, ícones Lucide e as regras do Feed (saldo fora do Feed, imagem sem corte).

**Pendente:** o dono aprovar, no todo ou por área. Depois disso, aplicar no código área por área, gerar o APK e fazer push na `main`. Nomes e números das telas são exemplos.

---

## 2026-12-23 — Layout refinado aplicado no app todo e barra de notificações (2.2.0)

- **Decisão do dono:** proposta de layout aprovada ("pode codificar, gostei do resultado").
- **Feito:** o novo layout em todas as telas, inclusive as de admin. Regras e base visual no doc 35.
- **Pedido do dono, no meio da entrega:** validar que o cabeçalho não atrapalha a barra de notificações do celular. Validado em cerca de 45 telas e janelas com a barra simulada. Um problema achado e corrigido: no cadastro, o texto passava por baixo da barra ao rolar. Um teste automático protege a regra.
- **No APK:** ícones da barra sempre claros e fundo escuro atrás dela.
- **Decisões tomadas na entrega (o dono pode mudar):** doc 35, seção 4.
- **Pendente:** reimplantar o **web** no Easypanel, porque o app carrega o site e o layout só aparece depois disso; conferir num celular de verdade.

---

## 2026-12-23 — Avisos no celular e exportação das configurações (2.3.0)

- **Decisão do dono:** Firebase para o APK e avisos do navegador para o PWA no iPhone.
- **Feito:** doc 34, etapa 7. Sete assuntos que a pessoa liga e desliga, fila sem repetição, silêncio à noite, limite por dia e resumo. Detalhes no doc 36.
- **Pedido do dono, no meio da entrega:** exportar as configurações para virarem o padrão do jogo. Botão em Configuração, com arquivo ou copiar (doc 36, seção 6).
- **Decisões tomadas na entrega (o dono pode mudar):** silêncio das 22h às 8h, até 8 avisos por dia, o texto dos comentários não aparece no aviso, curtida não gera aviso.
- **Problema achado e corrigido antes de publicar:** o worker não subia por causa de um import da biblioteca de envio. Os testes não pegaram; apareceu ao rodar o serviço compilado.
- **Pendente (dono):** criar o projeto no Firebase e as chaves do navegador (doc 36, seção 5). Sem elas, os avisos ficam desligados e o resto funciona igual. Depois, gerar o APK 2.3.0 e testar num Android e num iPhone.

---

## 2026-12-23 — Eventos da Democracia de volta

- **Pedido do dono:** antes do push da 2.3.0 na `main`, trazer de volta a aba de eventos, com convocação pelo grupo.
- **Feito:** aba Eventos em Governo, com agenda, inscrição, vagas, lista de inscritos, cancelamento e convocação no grupo do WhatsApp e no celular (doc 37).
- **Decisões tomadas na entrega (o dono pode mudar):** só a administração cria e convoca; os nomes dos inscritos só aparecem para ela; lembrete 24 horas antes; 10 minutos entre convocações.
- **Pendente (dono):** `WAHA_DEFAULT_CHAT_ID` na API e um teste num grupo de verdade.

---

## 2026-12-23 — APK mais limpo e cadastro de desenvolvedor

- **Pedido do dono:** publicar a versão de release sem avisos do Play Protect.
- **Achado:** o APK já era de release. O plugin de login levava o kit do Facebook e permissões de publicidade, sem uso; e desde 30/09/2026 o Google exige no Brasil desenvolvedor verificado.
- **Feito:** kit e permissões retirados, backup e conexão sem criptografia bloqueados, e o workflow recusa permissão não prevista (doc 38).
- **Publicado:** APK 2.3.0 de release na `main`, com Firebase, 5,5 MB (antes 5,8 MB, sem Firebase).
- **Pendente (dono):** cadastro no Android Developer Console e registro do pacote `com.ilc.cidadao`; teste num aparelho.

---

## 2026-12-23 — Botão voltar do celular

- **Pedido do dono:** corrigir os botões do celular, como o de voltar.
- **Feito:** voltar fecha a janela de cima antes de trocar de tela, pergunta quando há algo a perder e, no Início do app, pede um segundo toque para sair (doc 35, seção 4). Stories e editor de texto deixaram de ficar embaixo da barra de botões.
- **Pendente:** conferir num celular de verdade.

## 2026-12-23 — Plano do jogo dos espiões

- **Pedido do dono:** um jogo de dedução em grupo, na vertical, com salas por chave, espiões entre os Democratas e os bonequinhos do Conflito com personalização.
- **Feito:** só o plano, no doc 39: regras, telas, tempo real, segurança, etapas e decisões. **Nada foi programado.**
- **Pendente (dono):** aprovar o plano e responder à seção 9 do doc 39.

---

## 2026-12-23 — Jogo dos espiões, etapa 1: salas

- **Decisão do dono:** pode haver um serviço a mais no Easypanel para o servidor do jogo.
- **Feito:** serviço `apps/rooms`, bilhete de entrada, chave de 6 caracteres, sala de espera e volta ao mesmo lugar depois da queda (doc 39, seção 0). Migration `0043_salas_espioes`, `Dockerfile.rooms` e rota `/salas` no nginx.
- **Decisão tomada na entrega:** o atalho aparece só para a administração até existir partida.
- **Decisão do dono, no mesmo dia:** a partida é na **horizontal**, e não mais na vertical. Entrada e sala de espera seguem em pé (doc 39, seção 2).
- **Pendente:** criar a `ilc-salas` no Easypanel (doc 11, seção 4.6), conferir num celular e decidir tom e prêmio (doc 39, seção 9).

---

## 2026-12-23 — Jogo dos espiões: teste sem conta e relatos

- **Pedido do dono:** uma forma de debug para entrar, validar e pedir melhorias.
- **Feito:** link de teste, painel de teste, jogadores de teste e relatos de erro ou melhoria (doc 39, seção 0.1). Migration `0044_teste_espioes`.
- **Decisão tomada na entrega:** nada de login sem senha no app, que é público. O link só alcança as salas do jogo.
- **Pendente:** conferir em celulares, com a `ilc-salas` no ar.

---

## 2026-12-23 — Jogo dos espiões, etapa 2: a ronda no Arquivo

- **Feito:** partida na horizontal, mapa do Arquivo Nacional, bonecos com cor e número, andar com paredes e visão, e jogadores de teste que passeiam (doc 39, seção 0.2).
- **Decisões tomadas na entrega (o dono pode mudar):** o desenho gira sozinho com a tela em pé, sem exigir APK novo; quem está fora da visão nunca é enviado ao celular; ainda não há papéis nem tarefas.
- **Incidente:** a senha do banco apareceu num print do log do Easypanel. Recomendado trocá-la.
- **Pendente:** medir num celular simples antes da etapa 3, e decidir tom e prêmio.

---

## 2026-12-23 — Jogo dos espiões, etapa 3: partida completa e prêmio

- **Decisões do dono:** ninguém morre (custódia e afastamento); o prêmio é Đ e 1 acelerador por partida, até 10 aceleradores por dia; os limites de Đ por dia e por semana ele define depois; 8 tarefas que mudam a cada jogo.
- **Feito:** papéis, 8 tarefas em lugares sorteados, prisão, aviso, sino, assembleia com frases prontas, voto, fim de partida, mapa com as tarefas, jogadores de teste que jogam de verdade e simulador de equilíbrio (doc 39, seção 0.3). Migration `0045_partidas_espioes`.
- **Decisões tomadas na entrega (o dono pode mudar):** o Đ fica desligado até os dois tetos serem definidos; o acelerador é universal e vem ganhando ou perdendo; Đ10 por partida é ilustrativo; partida com jogador de teste não dá prêmio; cada pessoa recebe 6 das 8 tarefas.
- **Defeito achado na conferência:** a assembleia abria com a tela vazia nos navegadores mais novos. Corrigido antes do envio.
- **Pendente:** jogar com pessoas em celulares de verdade; tetos de Đ; etapas 4 a 6.

---

## 2026-12-23 — Infiltrados, etapas 4 a 6: jogo completo e aberto a todos

- **Pedido do dono:** terminar todas as etapas para ele validar e comentar no fim.
- **Etapa 4:** sabotagens (luzes, portas e alarme), dossiê, texto livre com filtro e regras da sala (doc 39, seção 0.4).
- **Etapa 5:** aparência do guarda, 4 medalhas, plano do dia, silenciar, denunciar, moderação e painel das partidas (doc 39, seção 0.5). Migration `0046_comunidade_espioes`.
- **Etapa 6:** Arquivo Nacional no Mundo, salas abertas, convocação no grupo, sons, atalho em Jogos para todos e giro nativo no Android (doc 39, seção 0.6).
- **Decisões tomadas na entrega (o dono pode mudar):** só a administração convoca no grupo oficial; 10 partidas por dia com o mesmo grupo valem prêmio; denúncia procedente tira o texto livre por 7 dias; o servidor não confirma pista contada; as regras da sala não mudam o prêmio; ligar pistas e sabotagens é o padrão.
- **Defeitos achados na conferência:** avisos cobriam os botões da partida; trocar o número preferido na espera não valia na sala; botões da moderação saíam da tela em celulares estreitos. Corrigidos.
- **Pendente:** jogar em celulares de verdade; colocar o Arquivo Nacional no mapa em produção; tetos de Đ; APK novo para girar a tela sozinho.

---

## 2026-12-23 — Infiltrados: tarefas com visual, resposta e desafio

- **Pedido do dono:** aplicar as três melhorias recomendadas nas tarefas.
- **Feito:** aparência própria nos 16 lugares, animação e som em cada toque, carimbar com decisão de aprovar ou recusar, energia com chaves ligadas por cabo e três defeitos diferentes no falso (doc 39, seção 0.7).
- **Decisões tomadas na entrega (o dono pode mudar):** o conserto das luzes não tem cabo; carimbar caiu de 6 para 4 papéis; a espera entre prisões em salas de 8 tarefas subiu de 1,45 para 1,6.
- **Pendente:** ouvir de pessoas de verdade se as tarefas divertem, e ouvir os sons num celular.

---

## 2026-12-23 — Infiltrados: toque e tamanho de tela

- **Pedido do dono:** aprimorar mais a responsividade e o toque das ações.
- **Defeitos achados:** andando com um polegar, o outro não conseguia agir; um toque fora fechava a tarefa e perdia o progresso; puxar a janela não funcionava com o jogo girado; o botão do dossiê saía da tela em celulares pequenos. Corrigidos.
- **Feito:** ações no instante do toque, direcional mais leve que segue o polegar, botões e tarefas que se ajustam ao tamanho da tela, assembleia compacta e tremor curto (doc 39, seção 0.8).
- **Decisão tomada na entrega (o dono pode mudar):** a tarefa só fecha no X, puxando ou no botão voltar.
- **Pendente:** conferir em celulares de verdade; o tremor dentro do app pede um APK novo.

---

## 2026-12-23 — APK 2.4.0 e push na `main`

- **Pedido do dono:** fazer os ajustes e relançar o APK. A publicação sai da `main`, então as tarefas novas e as melhorias de toque foram para lá.
- **O que o APK 2.4.0 traz:** a tela deita sozinha na partida dos Infiltrados e os botões tremem de leve ao toque. O resto chega pelo site, sem APK novo.
- **Ajuste:** `VIBRATE` entrou na lista de permissões conferidas (doc 38).
- **Pendente (dono):** implantar `ilc-api`, `ilc-salas` e `ilc`, atualizar o app e testar a tela deitada e o tremor num celular.

---

## 23/12/2026: Infiltrados: erro de conexão ao criar sala

**Relato do dono:** ao criar sala em produção, aparece erro de conexão.

**O que se sabe:** no ambiente de desenvolvimento a sala é criada, inclusive passando por um nginx com a configuração do site. O botão "Criar sala" só aparece com o serviço de salas vivo. Dois defeitos de implantação produzem exatamente aquele erro, e os dois foram reproduzidos: (1) `ROOMS_UPSTREAM` ausente ou errada no serviço `ilc`; (2) `ilc-salas` publicada antes de a `ilc-api` aplicar as migrations. **Qual dos dois ocorre em produção ainda depende da conferência do dono.**

**O que mudou:**

- a criação de sala tenta três vezes antes de desistir;
- a mensagem não culpa mais a internet da pessoa; o administrador vê na tela qual ligação está quebrada e o que fazer;
- novo endereço `/salas/saude`, que diz se o site alcança as salas e se elas leem o banco;
- o nginx aceita `ROOMS_UPSTREAM` sem `http://` e com barra no fim.

**Onde:** `apps/web/nginx.conf.template`, `apps/web/src/spy/connection.ts`, `apps/rooms/src/server.ts`, `packages/core/src/spy.ts` (`checkSpyEntry`), doc 11 (seção 4.6). Teste novo em `apps/rooms`.

---

## 23/12/2026: Mais personalização do soldado e janelas que rolam até o fim

**Pedidos do dono:** mais itens para personalizar os soldados, livres e conquistados; e conferir a rolagem, porque a barra do Android cobria alguns itens.

**A barra do Android:** a causa era a rolagem desligada nas janelas altas (`.sheet.tall`). O fim delas, inclusive o botão Salvar, ficava fora de alcance. Afetava Meu guarda, novo evento, convocar, inscritos e painel de teste. Agora elas rolam, e o botão principal pode ficar preso acima da barra (`.sheet-foot`). Conferido com barra de 48 px em 22 telas e nas janelas principais; há teste automático para não voltar.

**A personalização:** de 9 para 44 itens em seis partes (uniforme, pintura, cabeça, rosto, costas e companhia), 17 livres e os demais ganhos usando o aplicativo todo. A tela também abre no Conflito, na aba Evolução. Detalhe no doc 39, seção 0.9.

**Para publicar:** `ilc-api` (aplica a migration `0047`), `ilc-worker`, `ilc-salas` e `ilc`, nesta ordem. Não precisa de APK novo.

**Não conferido:** celular de verdade.

---

## 24/12/2026: Alpha 1.0, valores das etapas, questionário e checklist

**Pedidos do dono:** deixar o aplicativo fixo com base nos seis documentos de rebalanceamento; um questionário para os jogadores a cada dois dias de uso; e o checklist de validação.

**O que foi feito:**

- regras e valores das etapas 1 a 5 no servidor e nas telas, gravados uma vez no banco com auditoria (`applyAlphaConfig`, migration `0048`);
- questionário de 8 perguntas no Início, com respostas sem nome para a administração;
- tela **Alpha 1.0** (`/admin/alpha`) com respostas, checklist e valores fora dos documentos;
- simulações de 16, 30, 54, 120 e 365 dias em banco separado, sem nenhuma falha contábil.

**Achados:** impostos recolhem muito menos do que as recompensas distribuem, e contratar funcionário rende pouco. Detalhe no doc 40, seção 5.

**Decisões tomadas na entrega, que o dono pode mudar:** doc 40, seção 7. **Pendente:** doc 40, seção 8. As novidades do Mundo e do Conflito pedidas em 23/12 ficaram para depois da avaliação, como recomenda a Etapa 6.

**Para publicar:** `ilc-api`, `ilc-worker`, `ilc-salas` e `ilc`, nesta ordem. Os valores mudados à mão na Configuração de produção serão trocados uma vez pelos dos documentos.

**Não conferido:** celular de verdade e jogadores reais. O checklist começa em 0 de 12.

---

## 24/12/2026: Alpha 1.0 na `main` e pedido sobre os funcionários

**Envio:** a pedido do dono, a Alpha 1.0 foi para a `main` (`232fa48`). Falta o dono reimplantar no Easypanel.

**Pedido do dono, anotado para as próximas etapas:** contratar precisa valer a pena. Reduzir a parte da margem que vai para a folha e dar ao funcionário um bônus por tempo de serviço, talvez uma semana, à escolha: produzir mais, começar sozinho ou produzir mais rápido. Detalhe, sugestões e decisões em aberto no doc 40, seção 10. Nada mudou no código.

---

## 24/12/2026: Perguntas dos exames por cargo e proposta dos 12 ramos de pesquisa

**Exames:** a pedido do dono, foram escritas 288 perguntas para os exames de promoção, por carreira e cargo. Entregues para validação, fora do repositório, que é público. Entram no jogo só depois de aprovadas (doc 40, seção 11).

**Pesquisa:** o dono definiu 9 ramos civis e 3 militares. A proposta de correspondência e os três passos estão no doc 40, seção 12. Nada mudou no código.

---

## 24/12/2026: validação das carreiras e missões que levam ao lugar certo

**Pedido do dono:** entrou como cientista, não achou a análise de dados do governo e pediu para validar se as carreiras estão completas.

- **Causa:** a Análise de Dados fica em Governo, aba Ciência, e só abre com pesquisa em andamento. A missão não levava até lá nem explicava isso.
- **Corrigido:** botão para o lugar de cada missão, motivo quando ela não pode ser cumprida e negociação entre jogadores valendo para o economista.
- **Conferido:** testes de integração e, no navegador, as 6 carreiras e o caminho completo do cientista (retomar pesquisa, analisar e resgatar).
- **Pendente do dono:** as decisões da tabela no [doc 21](21_CARREIRAS_E_XP.md), seção "Validação das carreiras". As principais: análise sem pesquisa ativa, engenheiro sem obras depois da terceira e nota mínima para a missão valer.

---

### 2026-12-24 — Editor de foto e stories em tela cheia

**Pedido do dono:** posts e stories mais editáveis, stories muito parecidos com o Instagram, corte e edição da foto antes de publicar e visualização otimizada. A decisão de "imagem nunca cortada" mudou: **cortar é opção, a foto inteira é o padrão**.

**Feito (doc 28, seção 9):**

- editor de foto com corte, giro, filtros, ajustes, textos e figurinhas; legenda editável depois de publicada, com auditoria;
- story em 9:16 com elementos que movem, giram e crescem, desenho, fundos e enquete;
- visualizador em tela cheia com gestos, "Visto por", curtida e anel de visto;
- Feed com carregamento automático e perfil em mural. Migration `0049_feed_stories_editor`.

**Conferido:** testes automáticos e o caminho completo no navegador, em 390×844 e 360×640, com o envio da foto simulado. **Falta:** testar em celular de verdade (Android e iPhone) e com o armazenamento de imagens real.

---

### 2026-12-24 — Menção no story e na publicação

**Relato do dono** sobre a menção no story e na publicação. **Achado:** em Figurinhas → Menção, a janela que se fechava devolvia o foco ao botão e tirava o cursor do campo: o `@` aparecia, mas nada do que se digitava entrava. **Corrigido** em `ui/Mention.tsx`: o campo retoma o foco. Quem não segue ninguém agora lê como citar, em vez de ver um `@` sem resposta.

**A decidir pelo dono:** sugerir qualquer cidadão pelas primeiras letras do apelido. Hoje vale a regra de 22/12: a lista mostra quem a pessoa segue, e os demais só pelo apelido completo.

---

### 2026-12-24 — Plano de novos mini jogos

**Pedido do dono:** plano de jogos por grau de complexidade (corrida infinita, bolhas, combinar três, empilhar blocos, passaportes e caminhão de carga). **Feito:** [doc 41](41_PLANO_NOVOS_MINI_JOGOS.md), com seis jogos em cinco graus, base comum, recompensa dentro do teto de Đ300 e etapas. **Nada programado:** espera as decisões da seção 7 do doc.

---

### 2026-12-24 — Protótipos dos seis mini jogos

**Pedido do dono:** prévia de cada jogo em imagem modelada e um PDF para aprovar. **Feito:** seis cenas em 3D com as peças do Mundo (`docs/assets/mini-jogos-novos/`) e o PDF `docs/prototipo/Novos_mini_jogos_para_aprovar.pdf`, com espaço para resposta em cada jogo e nas decisões gerais. As cenas saem de `scripts/prototipos` e não entram no aplicativo. **Falta:** a resposta do dono.

---

### 2026-12-24 — Ideias de jogos para cada carreira

**Pedido do dono:** duas ideias de jogo que combinem com cada carreira, liberadas ao entrar nela. **Feito:** 12 ideias, regra de liberação e recompensa em XP no [doc 41, seção 8](41_PLANO_NOVOS_MINI_JOGOS.md). **Nada programado:** espera a escolha do dono.

---

### 2026-12-24 — Protótipos dos doze jogos de carreira

**Pedido do dono:** PDF com as imagens de protótipo dos jogos de carreira. **Feito:** doze cenas em 3D (`docs/assets/jogos-de-carreira/`) e o PDF `docs/prototipo/Jogos_de_carreira_para_aprovar.pdf`, com 14 páginas e espaço para resposta. As peças comuns das cenas foram separadas em `scripts/prototipos/kit.ts`. **Falta:** a resposta do dono.

---

### 2026-12-24 — Estrutura dos seis novos mini jogos

**Pedido do dono:** push na `main` das correções e preparar o primeiro plano de mini jogos, com todos estruturados; os de carreira esperam. **Feito:**

- push na `main` até `04f9a0c` (menção corrigida, planos e protótipos);
- regras dos seis jogos em `packages/shared/src/arcade/`, com três níveis, e conferência no servidor em `packages/core/src/arcade.ts` ([doc 42](42_ESTRUTURA_NOVOS_MINI_JOGOS.md));
- jogador automático que mede cada nível; por ele foram ajustados os pedidos da Feira, a meta dos Balões e o dano à carga na Rota;
- o motor de atividades agora recusa a partida que chega antes do tempo que os próprios toques levariam.

**Decisão da entrega:** os jogos novos dividem as cinco partidas pagas por dia que já existem, em vez de somar três. **Nada visível ao cidadão:** faltam as telas, a começar pelo Posto de Fronteira, e a decisão do dono de quando ligar, por causa da Alpha.

---

### 2026-12-24 — Infiltrados: conexão mais estável

**Relato do dono:** a conexão não está tão estável. **Achado:** o celular só percebia a queda quando o sistema fechava a conexão; com a rede morta em silêncio, a partida congelava. O pedido de volta podia ficar pendurado, ações feitas na queda se perdiam e uma rede que soltava tudo de uma vez podia ser expulsa por excesso de mensagens. **Corrigido** em `apps/web/src/spy/connection.ts`, `motion.ts` e `apps/rooms/src/server.ts` (doc 39, seção 0), com testes. **Medido** no navegador, congelando o serviço de salas por 9 segundos no meio da ronda: percebeu em 7,3 s e voltou à mesma ronda em 0,2 s. **Falta:** medir em rede móvel de verdade. **Reimplantar:** `ilc` e `ilc-salas`.

---

### 2026-12-24 — Seis novos mini jogos com tela, ligados na branch

**Pedido do dono:** "Pode implementar os jogos já e depois de refinar eles siga para os da carreira". Isso vale mais que a recomendação de esperar a Alpha. **Feito:** telas em 3D do Posto de Fronteira (Ministério), Mestre de Obras (Residencial), Feira Nacional (Mercado), Balões da Praça (Praça), Entrega do Diário (Diário) e Rota da Carga (Fábrica, na horizontal), com prédio no Mundo e lista de Jogos. Interruptor `arcade.open` na Configuração. **Prêmio:** o mesmo de antes, Đ20 × nota dentro das cinco partidas pagas do dia. **Conferido no navegador** em 390×844, 360×640 e 844×390, com partidas inteiras enviadas e notas dadas pelo servidor; a entrega da Rota foi vista com um trajeto encurtado. **Falta:** celular de verdade e o pedido do dono para ir à `main` (doc 42).

---

### 2026-12-24 — Primeiro jogo de cada carreira

**Pedido do dono:** depois dos seis jogos abertos, seguir para os da carreira. **Feito:** Dados da Nação, Rede da Cidade, Carga Encaixada, Preço Justo, Contradição e Campo Seguro, com regras, conferência no servidor e tela em 3D ([doc 43](43_JOGOS_DE_CARREIRA.md)).

- Só joga quem tem a carreira ativa; ao entrar nela, abre a janela "Você liberou…".
- Rende 20 XP na primeira partida do dia com nota mínima (`xp.career_game`, ilustrativo) e cumpre a missão própria da carreira. Não paga Đ por partida.
- Aparece no cartão da carreira, na missão, em Jogos, nos prédios do Mundo e nos Serviços do Conflito.

**Pendente:** a segunda leva de seis jogos, o teste em celular de verdade e o push na `main`, que espera o pedido do dono.

---

### 2026-12-24 — Segundo jogo de cada carreira

**Pedido do dono:** "Pode seguir com o próximo de cada carreira". **Feito:** Mistura Certa, Ponte Firme, Linha de Montagem, Mesa do Banco, Acordo na Mesa e Vigia do Radar, com regras, conferência no servidor e tela em 3D conforme os protótipos ([doc 43](43_JOGOS_DE_CARREIRA.md)).

- Cada carreira passa a ter dois jogos no cartão, na missão e na janela "Você liberou…"; saiu o "Em breve".
- O Banco Central ganhou seu primeiro jogo. O Vigia do Radar também abre pelos Serviços do Conflito.
- Cada jogo rende 20 XP por dia, então são até 40, dentro do teto de XP de trabalho.

**Pendente:** o teste em celular de verdade e o push na `main`, que espera o pedido do dono.

---

### 2026-12-24 — Sons de ambiente, telas, momentos e toques

**Pedido do dono:** "Depois de terminar essa etapa adicionei sons ambientes e nas telas e momentos e de interação". **Feito:** som no app inteiro, criado pelo próprio aparelho, sem arquivos ([doc 44](44_SONS.md)).

- **Ambiente** no Mundo (dia e noite), no Conflito (clima da temporada e batalhas), nos mini jogos e na ronda do Infiltrados.
- **Telas, momentos e toques:** uma assinatura por área do menu, sons para patente, conquista, baú, obra, prêmio, marcha e ataque, e toque em botões, abas e chaves.
- **Perfil > Som:** chave geral, ambiente, toques e volume.
- O motor de som, que era só do Infiltrados, virou de todo o app (`apps/web/src/sound`).

**Pendente:** ouvir em celular de verdade e ajustar o que incomodar; o push na `main` espera o pedido do dono.

---

### 2026-12-24 — Miniatura própria para cada jogo

**Pedido do dono:** "Na aba de jogos aprimore as thumbs de cada um deles para saber o que é, em vez da foto do ministério". **Feito:** 24 miniaturas novas, uma por jogo, com um objeto grande e cor de fundo próprios, legíveis em tamanho pequeno ([doc 42](42_ESTRUTURA_NOVOS_MINI_JOGOS.md), seção "Miniaturas").

- Valem na aba Jogos, no cartão da carreira e na tela do prédio no Mundo. Infiltrados e Copa também ganharam a sua.
- Os dois quizzes, o Despacho e a Memória deixaram de usar a foto do prédio também na capa.
- O print do dono mostrava a versão anterior do site ("0 rodadas" e foto do museu): falta o serviço `ilc` atualizado ou o aplicativo recarregado.

**Pendente:** push na `main`, que espera o pedido do dono.

---

### 2026-12-24 — Aba Jogos em grade

**Pedido do dono:** "Tem como otimizar o layout da seleção de jogos como aumentou a coleção?". **Feito:** a lista de uma linha por jogo virou uma grade de três colunas, em grupos: Valem prêmio hoje, Em grupo, Para treinar e De outras carreiras ([doc 42](42_ESTRUTURA_NOVOS_MINI_JOGOS.md), seção "Aba Jogos").

- O prêmio da próxima partida (Đ, XP ou aceleradores) aparece por cima da miniatura, e o destaque do topo é sempre um jogo que ainda paga.

**Pendente:** push na `main`, que espera o pedido do dono.

---

### 2026-12-24 — Review de microinterações e sensação de conquista

**Pedidos do dono:** "Pode depois fazer um Review de micro interações em todo aplicativo?" e "Aprimore esses feedbacks visuais e também nos jogos também pra dar uma sensação de recompensa de conquista a finalizar e pegar na psicologia essa questão". **Feito** ([doc 45](45_MICROINTERACOES.md)):

- **Erros achados no review e corrigidos:** sem internet, o app ia para o login; Mundo ou Conflito que não baixava deixava a tela em branco; falha de leitura aparecia como lista vazia ou carregando sem fim.
- **App inteiro:** resposta ao toque, botão que mostra o trabalho e não repete o pedido, janela que desce ao fechar, abas, avisos, vibração com ajuste e menos movimento para quem pede.
- **Fim de partida:** nota, estrelas, prêmio e festa em etapas, com recorde pessoal (`previousBest`, calculado no servidor) e o próximo passo mais perto.
- `arcade/shell.ts` virou `shell-context.ts`: no Windows se confundia com `Shell.tsx`.

**Decisões tomadas na entrega (o dono pode mudar):** 80% e 95% para 2 e 3 estrelas; estrelas não pagam nem ficam guardadas; confete só com motivo; com o prêmio do dia completo, o botão principal é Concluir; vibração ligada por padrão.

**Pendente:** sentir a vibração e o ritmo num celular de verdade; as três recomendações do doc 45, seção 5; push na `main`, que espera o pedido do dono.

---

### 2026-12-24 — Tela preta depois de atualizar, e APK 2.5.0

**Relato do dono:** depois de atualizar o jogo ou o APK, ele "carrega e fica tela preta", e é preciso fechar e abrir. **Causa:** a tela antiga continuava aberta enquanto os arquivos dela eram trocados pelos da versão nova. Reproduzido com a versão da `main` e corrigido em camadas ([doc 11](11_DEPLOY_EASYPANEL.md), seção 12).

- Conferido no navegador: da versão da `main` para a corrigida e da corrigida para a seguinte, o Mundo abre já na versão nova.
- APK 2.5.0: página própria para quando o site não responde, e a tela é refeita se o Android encerrar a página.

**Pendente:** a parte do Android (página de sem conexão e tela refeita) só compila aqui; falta ver num celular. Push na `main` e deploy do `ilc`, que esperam o dono.

---

### 2026-12-24 — Push na `main` e APK 2.5.0 publicado

**Decisão do dono:** "Okay pode fazer o push e publicar o apk". A `main` recebeu a grade de jogos, as miniaturas, as microinterações e a correção da tela preta. O APK 2.5.0 foi assinado e publicado no site, e a conferência da `main` passou.

**Pendente:** o dono reimplantar `ilc-api`, `ilc-worker` e, por último, `ilc`; conferir num celular a troca de versão, a vibração e a página de sem conexão.

---

### 2026-12-25 — Plano de funcionários e preços, para aprovar

**Pedido do dono:** aumentar os valores de venda, cobrar o funcionário como porcentagem do lucro, aumentar a produção por funcionário, criar habilidades (iniciar sozinho, produzir mais) e entregar o plano em PDF e `.md`.

- **Achado:** hoje, contratar corta o lucro do dono pela metade em todas as empresas de nível I.
- **Proposta** ([doc 46](46_PLANO_FUNCIONARIOS_E_PRECOS.md)): preços de 1,5 a 3,4 vezes os atuais, mais demanda, equipe completa com +60% de produção por 20% do lucro, quatro níveis de funcionário e as habilidades Automático, Produção e Rapidez.
- **Conferido:** contas com as funções do jogo (`scripts/sim/src/plano-funcionarios.ts`) e simulação de 45 dias numa cópia separada, sem falha no livro de contas.
- **Nada mudou no jogo.**

**Pendente:** as sete decisões do dono (doc 46, seção 8).

---

### 2026-12-25 — Trigo mais caro no plano e venda explicada

**Pedidos do dono:** aumentar um pouco mais "a taxa do trigo"; receber o plano atualizado; aprimorar o mercado com retorno depois da venda, explicado na primeira venda após a atualização e disponível para consulta na parte de venda.

- **Plano (doc 46):** entendido como o **preço** do trigo: referência de Đ0,50 para Đ0,60. A farinha foi a Đ1,70 e o pão a Đ1,30, para o moinho e a padaria não perderem margem. Contas e simulações refeitas, sem falha no livro.
- **No aplicativo (doc 14, seção 12):** botão que já diz quanto entra, recibo da venda, lista "Suas vendas" com marcos e aviso do que foi vendido a outros cidadãos com a pessoa fora. Nenhum preço, imposto ou limite mudou.
- **Decisões tomadas na entrega (o dono pode mudar):** marcos não pagam nada; a explicação completa abre sozinha uma vez por aparelho; vender o próprio insumo mostra quanto custa comprá-lo de volta.
- **Conferido:** testes do servidor e da tela; vendas de verdade no navegador em 384 e 320 px, ao Mercado Nacional e a outro cidadão.

**Pendente:** o dono validar a venda explicada (doc 46, seção 9), responder às sete decisões (seção 8) e autorizar o envio à `main`.

---

### 2026-12-25 — Venda explicada na `main` e preços novos programados

**Decisão do dono:** "Pode fazer push na main e programar os preços novos". A `main` recebeu a tela de venda, e a conferência dela passou. A etapa 1 do [doc 46](46_PLANO_FUNCIONARIOS_E_PRECOS.md) foi programada na branch de trabalho.

- **Preços, demanda e oferta** da seção 2 do plano. O trigo vai de Đ0,20 a Đ0,60.
- **Equipe:** completa, rende +60% por 20% do lucro novo do dia, em qualquer nível. O salário vai para o fundo do Mercado Nacional.
- **Entrada num jogo em andamento:** uma vez por banco, com auditoria. Negociações e cestas antigas deixam de contar, e ordens abertas fora da faixa nova são canceladas com devolução (doc 46, seção 7).
- **Telas:** a aba Produção mostra o que o próximo ciclo rende e gasta já com a equipe; Contratar diz quanto cada um produz a mais e quanto do lucro recebe.
- **Conferido:** testes, incluindo a troca num banco com negociações, ordens e referência antigas; ensaio no banco de desenvolvimento, com as telas no navegador; simulação de 45 dias com 20 participantes e de 20 dias com 90, sem falha no livro e com os números previstos no plano.

**Enviado à `main`** em 25/12/2026, com a autorização do dono.

**Pendente:** o dono reimplantar `ilc-api`, `ilc-worker` e `ilc`, nessa ordem. Níveis e habilidades dos funcionários esperam aprovação.

---

### 2026-12-25 — Níveis e habilidades dos funcionários

**Decisão do dono:** "Pode seguir com os níveis e habilidades dos funcionários", sem esperar os 7 dias de teste. Os valores são os do [doc 46](46_PLANO_FUNCIONARIOS_E_PRECOS.md), seção 4.

- **Regras:** de Aprendiz a Mestre, a cada 7 dias trabalhados e com treino de Đ60, Đ90 e Đ120 pago ao Tesouro. Cada treino dá uma habilidade: Automático, Produção ou Rapidez. Trocar custa o último treino.
- **Automático:** começa o ciclo sozinho com o insumo do depósito e nunca compra nada. Sem insumo, avisa uma vez.
- **Telas:** aba Equipe com nível, habilidades, dias que faltam, treino e troca; aviso em "Para você hoje".
- **Decisões tomadas na entrega:** doc 46, seção 4, "Como ficou no jogo".
- **Conferido:** testes, com toque duplo no treino e dois workers ao mesmo tempo; telas no navegador em 384 e 320 px; simulações de 45 dias com 20 participantes e de 20 dias com 90, sem falha no livro.

**Enviado à `main`** no mesmo dia, com autorização do dono.

---

### 2026-12-25 — Efeitos da equipe e correção da partida da API

**Pedido do dono:** "preparar feedbacks visuais mais viciantes e interessantes pra esse processo".

- **Equipe:** rosto e capacete por nível, anel que anda, antes e depois na escolha, cerimônia de nível, progresso da equipe e o que ela produziu sozinha ([doc 45](45_MICROINTERACOES.md), seção 3). Só a tela mudou.
- **Falha encontrada e corrigida:** a API e o worker não subiam se, ao reiniciar, o Tesouro estivesse acima da parte dele na emissão (Đ1,5 milhão com os valores padrão), ou se `bcd.initial_issuance` tivesse mudado. A divisão da emissão era recalculada com o saldo do momento e o livro recusava a mesma chave com outro valor. Vinha da entrega da Alpha. Agora cada passo da partida acontece uma vez só (`bootstrap.ts`), com teste que falhava antes. Nenhum lançamento muda.
- **Conferido:** telas em 384 e 320 px, com movimento reduzido, toque para pular e troca.

**Pendente:** autorização do dono para enviar à `main`; reimplantar `ilc-api` (aplica a migration `0050`), `ilc-worker` e `ilc`.

---

## 25/12/2026 — Plano das melhorias das empresas e envio à `main`

- **Pedido do dono:** enviar à `main`, corrigir a API e gerar um plano técnico e outro em linguagem simples, com protótipos.
- **Enviado à `main`:** a correção da partida da API e do worker e os efeitos visuais da equipe. A pendência de autorização da entrada anterior está resolvida. Falta o dono implantar `ilc-api`, `ilc-worker` e `ilc`, nessa ordem. Não precisa de APK novo.
- **Plano técnico:** [`docs/47_PLANO_MELHORIAS_EMPRESAS.md`](47_PLANO_MELHORIAS_EMPRESAS.md), com dez melhorias em seis fases.
- **Plano em linguagem simples:** [`Melhorias_das_empresas.pdf`](prototipo/Melhorias_das_empresas.pdf), 13 páginas com uma tela desenhada para cada melhoria. As telas usam os componentes do aplicativo e os valores vêm dos preços e da produção de hoje.
- **Defeito encontrado ao planejar:** a falência não cancela as ordens abertas da empresa (doc 47, seção 4.2). Ainda não corrigido; vai junto com a fase 1.
- **Pendente:** as oito decisões do dono (doc 47, seção 9). Nenhuma melhoria foi programada.

---

## 27/12/2026 — Guia de continuidade e scripts do ambiente local

- **Pedido do dono:** um `.md` detalhado do contexto, porque a conversa vai virar um projeto.
- **Feito:** [`docs/48_GUIA_DE_CONTINUIDADE.md`](48_GUIA_DE_CONTINUIDADE.md), com situação, decisões em vigor, o que espera o dono, próximos trabalhos, armadilhas e publicação. Os scripts que só existiam na sessão foram para `scripts/dev` (verificar, subir e entrar).
- **Esclarecido com o dono:** os 20% do lucro são da equipe completa, somando todos.
- **Pendente:** a regra de branches para o projeto novo (doc 48, seção 10).

---

## 27/12/2026 — Empresas, fase 1: falência, metas e "Vale a pena?"

**Decisão do dono:** começar a fase 1 inteira do [doc 47](47_PLANO_MELHORIAS_EMPRESAS.md) agora, como exceção aos 7 dias de teste, em branch própria (`claude/project-thread-7t5g7n`). Nada vai para a `main` sem o pedido dele. As outras fases e a regra geral de branches seguem sem resposta.

- **Falência (defeito confirmado por teste e corrigido):** a empresa encerrada deixava as ordens na fila do Mercado. O dono perdia o produto reservado, e a compra sem caixa fazia falhar a venda de quem casasse com ela. Agora as ordens são canceladas antes da liquidação, o casamento e o livro ignoram empresa encerrada, e o fechamento diário acerta sozinho as que ficaram para trás ([doc 14](14_EMPRESAS_E_MERCADO.md), seção 6).
- **Metas:** sete medalhas novas da empresa, só reconhecimento, com as mais próximas e a comemoração (doc 14, seção 13).
- **"Vale a pena?":** lucro da semana, sobra por unidade, onde vender e em quantos dias o próximo nível se paga.
- **Sem migration, sem parâmetro novo e sem Đ novo.** Por isso não houve simulação de economia.
- **Decisões tomadas na entrega (o dono pode mudar):** doc 47, seção 3.3.
- **Conferido:** testes, com encerramento e compras ao mesmo tempo; telas no navegador em 384 e 320 px, sem rolagem lateral, e o botão voltar.

**Enviado à `main`** em 27/12/2026, com autorização do dono para esta entrega. Foram junto o doc 47, o guia (doc 48) e `scripts/dev`.

**Pendente:** o dono reimplantar `ilc-api`, `ilc-worker` e `ilc`, nessa ordem, e conferir som, vibração e confete no celular. Não precisa de APK novo.

---

## 27/12/2026 — Plano: miniaturas no bairro, serviços militares animados e aviso de promoção

- **Pedido do dono:** plano e protótipo em PDF para miniaturas e contagem na edição do bairro, quatro serviços por patente com animação própria, horas que faltam para a promoção e aviso ao poder evoluir.
- **Feito:** [doc 49](49_PLANO_BAIRRO_E_SERVICOS_MILITARES.md) e [`Bairro_e_servicos_militares.pdf`](prototipo/Bairro_e_servicos_militares.pdf), com telas e as 20 cenas desenhadas com o soldado do jogo. **Nada foi programado no jogo.**
- **Visto ao planejar:** o General não ganha nenhum serviço, e quem é promovido pela fila não recebe aviso.
- **Pendente:** as decisões do dono (doc 49, seção 7).

---

## 27/12/2026 — Bairro com miniaturas, horas na patente e aviso de promoção

- **Decisão do dono (cartão):** programar já as etapas 1 e 2 do [doc 49](49_PLANO_BAIRRO_E_SERVICOS_MILITARES.md), como exceção aos 7 dias da Alpha. Os 20 serviços animados ficam para depois do teste.
- **Construir:** foto de cada elemento, tirada do modelo do mapa, e quantos já existem no bairro. Prédio único já colocado aparece apagado, com o motivo.
- **Carreiras e Quartel:** o tempo que falta aparece em dias e horas, com a hora em que libera.
- **Aviso ao poder evoluir:** contador no menu, "Para você hoje" e o assunto novo "Promoção na carreira" nos avisos do celular, que também conta quando o tempo é cumprido e quando a vaga da fila sai.
- **Correção:** o PDF dizia que o jogo não avisava. O próximo passo do Início já mostrava a promoção pronta; faltava o resto.
- **Conferido:** testes, tipos, lint e formatação limpos; telas vistas em 384 e 320 px, sem rolagem lateral. A lista de assuntos não foi vista na tela (o navegador de teste bloqueia avisos) e o envio real depende das chaves do dono.
- **Sem** migration, parâmetro novo ou APK novo. **Enviado à `main`** em 27/12/2026, com autorização do dono, só para esta entrega. **Pendente:** ele reimplantar `ilc-api`, `ilc-worker` e `ilc`, nessa ordem.

---

## 27/12/2026 — Compra e venda entre jogadores

**Pedido do dono:** "otimize a parte de mecanica de compra e venda entre os players". Lido como melhorar a mecânica e a tela, sem mudar regra da economia. Feito na branch `claude/project-thread-y5l394`.

- **Defeito confirmado por teste e corrigido:** uma ordem de compra sem dinheiro no caixa fazia falhar a venda de qualquer pessoa que casasse com ela.
- **Tela nova "Negociar com cidadãos":** ofertas para tocar, preço sugerido, prévia do que acontece na hora, comparação com o país e andamento dos anúncios ([doc 14](14_EMPRESAS_E_MERCADO.md), seção 14).
- **Sem migration, sem parâmetro novo e sem Đ novo.** Por isso não houve simulação de economia.
- **Conferido:** testes e telas no navegador em 384 e 320 px, com compra e venda de verdade.

**Enviado à `main`** em 27/12/2026, com autorização do dono para esta entrega.

**Pendente:** o dono reimplantar `ilc-api`, `ilc-worker` e `ilc`, nessa ordem, e responder às três decisões do doc 14, seção 14. Não precisa de APK novo.

---

## 27/12/2026 — Vinte serviços militares animados

- **Decisão do dono:** fazer já os serviços animados, sem esperar os 7 dias da Alpha (muda a escolha feita horas antes).
- **Serviços:** quatro por patente, 20 no total, cada um com a própria cena 3D feita com o soldado do jogo. O General, que não ganhava nenhum, passa a ter quatro.
- **Ajuda na cena:** três jogadas curtas, uma vez por serviço; acertar soma 10% de XP, errar não tira nada.
- **Desafio final:** os serviços de risco agora variam entre rota, mensagem cifrada e carga do comboio.
- **Valores:** os 14 serviços novos e os 10% da ajuda são ilustrativos, à espera do dono. Nenhum paga Đ e o teto de 80 XP por dia não mudou.
- **Banco em uso:** a API completa sozinha a tabela `war.services` ao subir, sem mexer no que o admin editou. Sem migration e sem APK novo.
- **Conferido:** testes, tipos, lint e formatação limpos; os cinco gestos e os três desafios jogados no navegador até o fim, em 384 e 320 px. Falta medir a cena 3D num celular de verdade.
- **Enviado à `main`** em 27/12/2026, com autorização do dono para esta entrega.
- **Pendente:** o dono reimplantar `ilc-api`, `ilc-worker` e `ilc`, nessa ordem.

---

## 27/12/2026 — Quizzes e jogos voltam a contar no plano, nos passos e nas medalhas

**Origem:** relato de um jogador, que não conseguia concluir as tarefas. O dono pediu para validar e autorizou no cartão corrigir e enviar à `main`.

- **Defeito:** as partidas são gravadas como `minigame.quiz`, `minigame.quiz_diario`, `minigame.despacho` e `minigame.memoria`, mas o plano do dia, os primeiros passos e as medalhas procuravam os nomes curtos. Quiz da Escola, Despacho e Memória nunca contavam, e ninguém fechava os sete primeiros passos.
- **Por que os testes não viram:** eles gravavam a partida já com o nome curto. Agora há um teste que joga de verdade os quatro jogos e confere as três contagens.
- **Correção:** `QUIZ_CODES` e `BUILDING_GAME_CODES`, em `packages/shared/src/minigames.ts`, são a única lista usada.
- **Efeito:** os primeiros passos e as medalhas Estudante e Nota máxima reconhecem as partidas antigas. O prêmio do plano de dias passados não volta.
- **Decisão do dono (27/12/2026):** os seis jogos novos em 3D também contam em Jogar, no plano do dia e nos primeiros passos. Os jogos de carreira continuam contando em Trabalhar, pela missão.
- **Tela:** Carreiras e o passo "Aliste-se" dizem que entrar em outra carreira não tira a pessoa da atual.
- **Conferido:** todas as verificações limpas; Plano do dia e Carreiras vistos em 384 e 320 px, sem rolagem lateral.
- **Sem** migration, parâmetro novo ou APK novo. **Enviado à `main`** em 27/12/2026, com autorização do dono para esta entrega.

**Pendente:** o dono reimplantar `ilc-api`, `ilc-worker` e `ilc`, nessa ordem.

---

## 27/12/2026 — Prazo nos anúncios do Mercado

- **Decisão do dono:** fazer já o prazo dos anúncios, como exceção aos 7 dias da Alpha, e enviar à `main`.
- **Feito:** prazo de 1, 3 ou 7 dias ou sem prazo, devolução automática do produto ou do dinheiro e o assunto novo "Seus anúncios no Mercado" nos avisos do celular ([doc 14](14_EMPRESAS_E_MERCADO.md), seção 15).
- **Migration `0051`** (coluna `expires_at`) e parâmetro novo `market.order_valid_days`. Sem Đ novo e sem mudança de preço ou imposto; por isso não houve simulação de economia.
- **Conferido:** testes, com dois workers e um cancelamento ao mesmo tempo; telas em 384 e 320 px, sem rolagem lateral. O envio real do aviso depende das chaves do dono (doc 36, seção 5).

**Enviado à `main`** em 27/12/2026, com autorização do dono para esta entrega.

**Pendente:** o dono reimplantar `ilc-api` (aplica a migration), `ilc-worker` e `ilc`, nessa ordem. Não precisa de APK novo.

---

## 27/12/2026 — Revisão da experiência do jogador

- **Pedido do dono:** revisar a UX do jogo inteiro, para ficar mais intuitivo e divertido, e autorização para já programar as melhorias de tela.
- **Feito:** [doc 50](50_REVISAO_DE_UX.md). Aviso na hora quando uma tarefa conta, atalhos que abrem o lugar certo, balões e lista de lugares no Mundo, começo guiado, prova de carreira explicada, telas vazias com saída e textos internos trocados.
- **Defeitos corrigidos:** números parados na aba Cidadão, saída da conta quando o servidor está ocupado, abas do menu apagadas e aviso de erro atrás da janela.
- **Sem** migration, parâmetro novo, mudança de economia ou APK novo.
- **Enviada à `main`** com autorização do dono (27/12/2026). **Pendente:** ele implantar; conferir num celular de verdade; a decisão sobre o dinheiro do começo (doc 50, seção 5).

---

## 27/12/2026 — Constituição para ler e hino no jogo

- **Pedidos do dono:** ler a Constituição na aba Governo, para saber sobre o quiz; o hino enviado por ele na entrada e em Governo; 15 segundos dele na promoção.
- **Feito:** [doc 54](54_CONSTITUICAO_E_HINO.md). Aba Constituição com oito assuntos, que cobrem as 42 perguntas do banco; hino com chave própria no Perfil e botão nas telas.
- **Decisão:** o texto é um resumo do que já foi aprovado, porque o oficial, de 104 artigos, não está nos arquivos do projeto.
- **Enviada à `main`** com autorização do dono (27/12/2026).
- **Pendente:** o dono enviar o texto oficial; ouvir num celular.

## 27/12/2026 — Plano do bairro que cresce com os jogadores

- **Pedido do dono:** plano em PDF com protótipo para obras em conjunto com atributos (água, saúde, comida e felicidade), cadeias de produção, porto, exportações com prazo, aeroporto, aviões com avisos, trem e pesquisas visíveis no bairro. Ele pediu perguntas antes do PDF e imagens para cada ideia.
- **Decisões do dono (cartões):** votação dos jogadores; ajuda com material e trabalho; atributo baixo também reduz a produção; ampliar a própria empresa; fundo próprio para exportações; programar tudo assim que aprovar, sem esperar os 7 dias da Alpha.
- **Feito:** [doc 52](52_PLANO_BAIRRO_QUE_CRESCE.md) e [`Bairro_que_cresce.pdf`](prototipo/Bairro_que_cresce.pdf), com cenas 3D e 11 telas. **Nada foi programado no jogo.**
- **Pendente:** as decisões do doc 52, seção 11.

**Segunda versão, no mesmo dia.** O dono pediu educação, xerife que sobe para a polícia, bombeiros, esgoto e saneamento, quartel, mapa maior e troca do bairro sem descartar terreno, empresa ou produção.

- **Feito:** PDF com 31 páginas, 17 imagens 3D novas e cinco telas novas. O plano passou de 12 para 20 obras e de quatro para seis atributos.
- **Leitura do pedido:** o mapa real tem 40×40 lotes, não 12×12. A proporção de 12 para 15 leva a 50×50.
- **Achado:** `loadStarterWorld` hoje recusa a troca com terrenos ocupados. A trava só sai junto com a troca segura (doc 52, seção 7).
- O plano era o doc 50 e virou o 52, porque a revisão da experiência ficou com o 50 e outra entrega usa o 51. **Nada foi programado no jogo.**

**Terceira versão, no mesmo dia.** O dono pediu os avisos novos, o que anda no mapa e as pesquisas de hoje demonstradas no mapa.

- **Feito:** PDF com 37 páginas, um desenho para cada uma das 37 pesquisas, doze tipos de veículos e pessoas, cinco assuntos de aviso e um vídeo do movimento.
- **Achado:** no Mundo de hoje, carros e pessoas são só cenário, sem ligação com o jogo.
- **Porto e aeroporto evoluem por pesquisa**, a pedido do dono: três níveis cada, com cinco pesquisas novas. PDF com 38 páginas.
- **APK:** nenhuma etapa do plano pede APK novo. Os avisos no celular seguem dependendo das chaves do doc 36, seção 5.

---

## 27/12/2026 — Manutenção do jogo durante o deploy

- **Pedido do dono:** colocar o jogo em manutenção enquanto faz o deploy, antes do plano do bairro (exceção aos 7 dias da Alpha).
- **Feito:** [doc 51](51_MANUTENCAO.md). Botão do admin com recado opcional, bloqueio no servidor para quem não é da administração, tela que volta sozinha e a mesma tela quando a API está fora do ar.
- **Escolhas (o dono pode mudar):** o worker continua rodando; só os avisos no celular esperam a reabertura. O jogo não reabre sozinho.
- **Achado:** se o worker estiver parado à 00:00, a renda daquele dia não sai sozinha. Já era assim; por enquanto, evitar deploy em cima da meia-noite.
- **Conferido:** testes, tipos, lint e formatação; telas em 384 e 320 px, com o jogo fechando, a API caindo e voltando. O deploy de verdade no Easypanel não foi testado.
- **Sem** migration, parâmetro novo ou APK novo.
- **Enviado à `main`** em 27/12/2026, com autorização do dono, só para esta entrega.
- **Pendente:** o dono implantar `ilc-api`, `ilc-worker` e `ilc`, nessa ordem. A tela só ajuda a partir do deploy seguinte.

---

## 27/12/2026 — Bairro que cresce, etapa 1: mapa novo

- **Decisão do dono:** plano aprovado, com as 14 decisões. O modo de manutenção sai antes, em conversa própria. As etapas são entregues uma a uma (doc 53).
- **Programado:** mapa de 50 × 50, troca que mantém terrenos, empresas, obras e produções, e uma mudança grátis por terreno e por empresa. Migration `0052`.
- **Diferença do plano:** a troca não refaz o que o admin montou; só tira árvores no caminho e lotes vazios em lugar guardado.
- **Corrigido junto:** lote de empresa encerrada aparecia como terreno esperando lugar.
- **Enviado à `main`** em 27/12/2026, com autorização do dono, só para esta entrega.
- **Pendente:** deploy e a troca pelo botão em Construir. Falta medir num celular de verdade.

---

## 27/12/2026 — Bairro que cresce, etapa 2: bairro vivo

- **Programado:** seis atributos que somam ou tiram produção das empresas, votação da próxima obra, sete obras coletivas com material das empresas e dias de trabalho, prédios e canteiro no mapa, tela Nosso bairro e avisos. Migration `0053`. Detalhes no [doc 53](53_ETAPAS_DO_BAIRRO.md).
- **Escolhas (o dono pode mudar):** nasce desligado; o pedido da obra acompanha os jogadores ativos; o dia de trabalho vai para a obra ou para um projeto nacional; empate ou nenhum voto dá a primeira da lista; prédio de obra não se remove.
- **Simulado** com 20 e 90 participantes; resultado no doc 53.
- **Achado:** o Mercado Nacional não vendia tábua nem aço. Sem uma serraria e uma siderúrgica entre os jogadores, a obra não terminava.
- **Decisão do dono:** criar uma compra diária de recursos, em pequena quantidade, além da venda entre jogadores. Programada como **recursos do dia** ([doc 14](14_EMPRESAS_E_MERCADO.md), seção 17) e simulada: sem usinas, as obras passam a terminar.
- **Enviado à `main`** em 27/12/2026, com autorização do dono, só para esta entrega, com o bairro desligado.
- **Pendente:** deploy, trocar o mapa, dar verba à Infraestrutura e abrir o bairro. Os recursos do dia valem assim que o deploy terminar. Falta medir num celular de verdade.

---

## 27/12/2026 — Bairro que cresce, etapa 3: polícia e bombeiros

- **Pedido do dono:** seguir para a próxima etapa.
- **Programado:** duas carreiras com cinco patentes, habilidades e dois jogos cada; delegacia e Corpo de Bombeiros como obras do bairro; seis tipos de ocorrência, com viatura e caminhão andando no mapa; tela Ocorrências, avisos e som. Migration `0054`. Detalhes no [doc 53](53_ETAPAS_DO_BAIRRO.md).
- **Escolhas (o dono pode mudar):** atender não paga Đ, só XP e Segurança; o bairro ganha até 10 pontos por dia; ocorrência vencida não prejudica ninguém; nada age sobre outro jogador.
- **Perguntas das provas:** ficam fora do repositório público, em arquivo entregue ao dono, com importação pela tela da administração.
- **Conferido:** testes, tipos, lint e formatação; os quatro jogos e um chamado inteiro jogados no navegador.
- **Enviado à `main`** em 27/12/2026, com autorização do dono, só para esta entrega.
- **Pendente:** deploy e importar o arquivo das provas. Falta medir num celular de verdade.

---

## 27/12/2026 — Bairro que cresce, etapa 4: pesquisas no mapa e aviões

- **Pedido do dono:** as pesquisas aparecerem no mapa, avião passando com avisos, e seguir para esta etapa.
- **Programado:** uma peça no mapa para cada uma das 37 pesquisas, com popup e atalho nos dois sentidos com a Ciência; placa na pesquisa em andamento; avião com faixa que leva notícias do jogo e recados do admin; aviso no celular quando uma pesquisa termina. Migration `0055`. Detalhes no [doc 53](53_ETAPAS_DO_BAIRRO.md).
- **Escolhas (o dono pode mudar):** as peças são enfeite e não ocupam lote; valem já no deploy, sem depender do bairro aberto; o avião passa a cada 5 minutos e nunca leva texto de jogador; até três recados no ar.
- **Conferido:** testes, tipos, lint e formatação; peças, popup, placa, faixa, noite e recados vistos no navegador.
- **Enviado à `main`** em 27/12/2026, com autorização do dono, só para esta entrega.
- **Pendente:** deploy. Falta medir num celular de verdade.

---

## 27/12/2026 — Bairro que cresce, etapa 5: empresa que cresce

- **Pedido do dono:** a fazenda evoluir para moinho e padaria dentro da própria empresa, e seguir para esta etapa.
- **Programado:** ampliação pela cadeia no mesmo lote, com obra de 24 ou 48 horas; uma produção por etapa; destino do que é produzido; prédios juntos no mapa; aviso no celular. Migration `0056`. Detalhes no [doc 53](53_ETAPAS_DO_BAIRRO.md).
- **Escolhas (o dono pode mudar):** as três cadeias entram juntas; o crescimento vale nos dois sentidos; nível e equipe são comuns às etapas; as ampliações nascem abertas; o pão especial espera quem o compre.
- **Simulado** 90 dias com 40 participantes. A produção do país cresce 78% e a inflação fica em zero. Quem fica com uma etapa só pode ganhar menos, e o fundo do Mercado usa mais a Reserva.
- **Conferido:** testes, tipos, lint e formatação; ampliar, obra, etapas, destino, mercado e mapa vistos no navegador, também em tela de 320 px.
- **Enviado à `main`** em 27/12/2026, com autorização do dono, só para esta entrega.
- **Pendente:** deploy. Falta medir num celular de verdade.

---

## 27/12/2026 — Bairro que cresce, etapa 6: porto e trem

- **Pedido do dono:** seguir para esta etapa, com porto, exportação com tempo e ferrovia.
- **Programado:** sete obras novas; navios de quatro países inventados que compram das empresas; trem de carga três vezes por dia; oito enfeites de fora para os terrenos; mar, navio e trem no mapa; tela Porto e avisos. Migration `0057`. Detalhes no [doc 53](53_ETAPAS_DO_BAIRRO.md).
- **Escolhas (o dono pode mudar):** nasce desligado; o navio paga 25% acima do Mercado Nacional; cada pessoa embarca até um quarto da carga; caixa inicial de Đ 100 mil da Reserva e limite de Đ 2 mil por dia; os preços dos enfeites são ilustrativos.
- **Simulado** 90 dias com 40 participantes: 74 navios, Đ 103 mil vendidos e inflação zero. O caixa do porto encolhe e dura perto de cinco meses se ninguém comprar mais enfeites.
- **Conferido:** testes, tipos, lint e formatação; mapa de dia e de noite, embarque, trem, enfeites e votação vistos no navegador, também em tela de 320 px.
- **Enviado à `main`** em 27/12/2026, com autorização do dono, só para esta entrega.
- **Pendente:** deploy, construir o porto e abrir o comércio. Falta medir num celular de verdade.

---

## 27/12/2026 — Bairro que cresce, etapa 7: quartel, aeroporto e níveis

- **Pedido do dono:** seguir para esta etapa; porto e aeroporto evoluem com pesquisas.
- **Programado:** quartel, teatro, estádio e aeroporto; níveis II e III do porto e do aeroporto; cinco pesquisas novas; pedidos de avião com prazo curto; tela Aeroporto; aviões que decolam no mapa. Migration `0058`. Detalhes no [doc 53](53_ETAPAS_DO_BAIRRO.md).
- **Escolhas (o dono pode mudar):** o avião paga 40% acima do Mercado Nacional; um pedido por pessoa por dia, dois no nível II; os aviões usam até 30% do limite diário do porto; cada nível custa o mesmo que a primeira obra.
- **Simulado** 90 dias com 40 participantes, no nível I e no III: inflação zero. O caixa do porto passa a durar cerca de três meses, em vez de cinco.
- **Corrigido junto:** a marca de seleção riscava as pistas; no modo economia do mapa, um avião de saída ficaria preso na pista.
- **Conferido:** testes, tipos, lint e formatação; prédios, obras, níveis, decolagem, noite, votação e envio vistos no navegador, também em tela de 320 px.
- **Enviado à `main`** em 27/12/2026, com autorização do dono, só para esta entrega.
- **Pendente:** deploy. Falta medir num celular de verdade.

---

## 27/12/2026 — Bairro que cresce, etapa 8: móveis, máquinas e pão especial

- **Origem:** última etapa do plano aprovado pelo dono (doc 52).
- **Programado:** marcenaria e fábrica de máquinas, com os prédios no mapa; pão especial como segunda receita da padaria; máquinas que encurtam os ciclos por 7 dias; quatro enfeites de terreno feitos com móveis; tela Enfeites. Migration `0059`. Detalhes no [doc 53](53_ETAPAS_DO_BAIRRO.md).
- **Escolhas (o dono pode mudar):** preços, demanda e receitas dos três produtos; máquinas com 10% de efeito; peso zero na cesta da inflação; vale desde o deploy, junto com as ampliações.
- **Simulado** 90 dias com 40 participantes: inflação zero e nenhuma regra do dinheiro quebrada.
- **Corrigido junto:** o aviso "O bairro cresceu" podia mostrar os dados do lugar errado quando o Mundo abria por um atalho; a aba Mercado repetia o ponto em "un."; o estoque agora quebra em linhas na tela pequena.
- **Conferido:** testes, tipos, lint e formatação; prédios, receita, máquinas, enfeites, venda e recursos do dia vistos no navegador, também em tela de 320 px.
- **Enviado à `main`** em 27/12/2026, com autorização do dono, só para esta entrega.
- **Pendente:** deploy. Falta medir num celular de verdade.

---

## 27/12/2026 — Janela de novidades depois da manutenção

- **Pedido do dono:** um resumo das atualizações para a pessoa abrir depois da manutenção.
- **Feito:** janela que aparece uma vez na volta, com 11 novidades e atalho para cada uma, e a entrada Novidades na folha Mais ([doc 51](51_MANUTENCAO.md), seção 6). O que ainda está fechado só é anunciado quando o dono abrir.
- **Conferido:** testes, tipos, lint e formatação; abertura, fechamento, atalho e tela de 320 px vistos no navegador.
- **Sem** migration, parâmetro novo ou APK novo. **Enviado à `main`** em 27/12/2026, a pedido do dono. **Pendente:** deploy.

## 27/12/2026 — Botões colados, foto no perfil e nome da empresa

- **Deploy:** o dono confirmou que a versão com as oito etapas do bairro e a janela de novidades está no ar.
- **Pedidos do dono:** revisar os menus para os botões não encostarem; mostrar a foto no perfil aberto pelo Feed; permitir editar o nome da empresa.
- **Botões:** no cartão da obra do terreno, "Faltam materiais" encostava em "Comprar recursos do dia". O espaço virou regra geral para cartões e janelas de baixo ([doc 35](35_LAYOUT_REFINADO.md), regra 8). Também corrigidos o pedido de avião e os botões de mais e menos do preço.
- **Foto:** o perfil público e a lista do esquadrão só olhavam a foto enviada no app e ignoravam a da conta Google, que o Feed já mostrava.
- **Nome da empresa:** lápis ao lado do nome, na tela da empresa. De graça e sem limite de trocas; o dono pode mudar isso ([doc 14](14_EMPRESAS_E_MERCADO.md), seção 21).
- **Conferido:** testes, tipos, lint e formatação; 33 telas medidas no navegador, parte a 390 px e parte a 320 px, sem botões encostados; foto e troca de nome vistas funcionando.
- **Sem** migration, parâmetro novo ou APK novo. **Enviado à `main`** em 27/12/2026, a pedido do dono, só esta entrega. **Pendente:** deploy de `ilc-api`, `ilc-worker` e `ilc`.

---

## 27/12/2026 — Índices da cidade no mapa e bônus das construções

- **Pedido do dono:** um painel no Mundo com o índice geral da cidade, que abre e mostra a porcentagem dos outros, e a descrição dos bônus nas construções e evoluções.
- **Feito:** painel à esquerda do mapa, o que cada obra, nível e pesquisa soma, e o bônus da empresa aberto em partes ([doc 53](53_ETAPAS_DO_BAIRRO.md), última seção). O geral é a média dos seis índices.
- **Conferido:** testes, tipos, lint e formatação; painel, balões, porto e empresa vistos no navegador, o painel também a 320 px e com índices baixos.
- **Sem** migration, parâmetro novo, APK novo ou mudança de valor. **Enviado à `main`** em 27/12/2026, com autorização do dono. **Pendente:** deploy de `ilc-api`, `ilc-worker` e `ilc`.

---

## 27/12/2026 — Votação que todos veem e tela de pesquisa

- **Pedidos do dono:** melhorar a votação para todos verem e participarem da escolha das pesquisas; arrumar a tela de pesquisa, que ele achou perdida.
- **Votação:** o admin leva pesquisas a voto num passo só; o botão Votar aparece no Início e no mapa; os aviões anunciam; o celular avisa no último dia quem não votou e conta o resultado ([doc 23](23_SNPP_PARTICIPACAO_POPULAR.md), seção 7).
- **Tela de pesquisa:** votação e andamento primeiro, o resto em três filtros e os detalhes a um toque ([doc 20](20_PESQUISA.md), seção 3).
- **Corrigido junto:** encerrar etapa e cancelar votação agora pedem confirmação; a cédula não vem mais marcada em Branco; começar uma pesquisa sem votação pede confirmação.
- **Sem** migration, parâmetro novo, APK novo ou mudança nas regras do voto. **Enviado à `main`** em 27/12/2026, com autorização do dono. **Pendente:** deploy de `ilc-api`, `ilc-worker` e `ilc`; o dono decidir se a votação abre e começa a mais votada sozinha.

---

## 28/12/2026 — Acertou ou errou na hora, nos quizzes

- **Pedido do dono:** mostrar se a pessoa acertou ou errou logo após cada resposta, antes da próxima pergunta.
- **Feito:** Quiz Diário, Constitucional e Profissional mostram a certa, a errada e a explicação na hora ([doc 10](10_MINI_JOGOS.md), Correção na hora). A prova de ingresso, o exame de promoção e a Copa seguem com o resultado no fim.
- **Mudança de regra que veio junto:** ver o primeiro resultado já usa a partida que vale no dia. Quem para no meio recebe pelo que acertou, em vez de perder tudo. Sem isso, daria para ver o erro, sair e recomeçar até acertar tudo.
- **Conferido:** testes novos da correção, do abandono e do recomeço; telas vistas no navegador a 384 e 320 px, com acerto, erro, tempo esgotado, parada no meio e falha do servidor.
- **Sem** migration, parâmetro novo, APK novo ou mudança de prêmio. **Enviado à `main`** em 28/12/2026, com autorização do dono, só esta entrega. **Pendente:** deploy de `ilc-api`, `ilc-worker` e `ilc`, nessa ordem.

---

## 28/12/2026 — Feira Nacional com mapa de 40 fases

- **Pedido do dono:** aproximar a Feira do ritmo dos jogos de juntar três mais conhecidos, com perguntas a ele antes. **Escolhas dele:** 40 fases; tentar de novo à vontade; ajudas ganhas só jogando; posição entre quem a pessoa segue. Durante o trabalho pediu também combinar duas especiais iguais, carrinho de coluna e recomeçar o mapa depois da última fase, mantendo as ajudas.
- **Relato dele:** cumpriu tudo na última jogada e viu 90%. Era a regra antiga, que guardava 10 pontos para jogadas que sobrassem. Agora cumprir tudo vale 100%.
- **Feito:** peças especiais e combinações, cinco obstáculos, estrelas, ajudas, mapa, efeitos, sons e arte própria ([doc 55](55_FEIRA_NACIONAL.md)). O prêmio por partida e o limite do dia não mudaram; quem vence passa a receber sempre os Đ20.
- **Conferido:** testes, tipos, lint e formatação; partida inteira jogada no navegador e aceita pelo servidor, em 384 e 320 px. A dificuldade foi medida só com jogador automático.
- **Com** migration `0060_feira_fases`; sem parâmetro novo e sem APK novo. **Enviado à `main`** em 28/12/2026, com autorização do dono, só esta entrega. **Pendente:** teste em celular de verdade e deploy de `ilc-api`, `ilc-worker` e `ilc`.

---

## 27/12/2026 — Plano dos serviços da cidade

- **Pedidos do dono:** aviões que mudam com o nível do aeroporto; polícia e bombeiros sem carreira, com os jogos abertos a todos; jogos e prédios de lixo, médico, transporte público e táxi, sem carreira nova; post automático do governo no Feed quando uma pesquisa ou um prédio fica pronto. Pediu um PDF visual para aprovar.
- **Feito:** plano de 18 páginas, com imagens de cada ideia e dez decisões para ele marcar ([doc 57](57_PLANO_SERVICOS_DA_CIDADE.md)). Nada foi programado no jogo.
- **Pendente:** a resposta do dono.

---

## 28/12/2026 — Balões da Praça com mapa de 40 fases

- **Pedido do dono:** aprimorar os Balões com o que foi aprendido na Feira, deixar escolher o balão da fila e acrescentar poderes.
- **Feito:** tocar na fila escolhe o balão sem gastar tiro; quatro balões especiais, ganhos por boas jogadas, que se juntam dois a dois; quatro obstáculos, estrelas, três ajudas, mapa, efeitos e sons ([doc 56](56_BALOES_DA_PRACA.md)).
- **Escolhas adotadas sem perguntar, iguais às da Feira:** 40 fases, tentar à vontade, ajudas ganhas só jogando, posição entre seguidos sem prêmio, cumprir tudo vale 100% e recomeço que mantém as ajudas. Quem já jogava começa na fase 1. O dono pode mudar qualquer uma.
- **Prêmio:** o valor por partida e o limite do dia não mudaram. Quem vence passa a receber sempre os Đ20.
- **Peças comuns:** o mapa, o progresso e as ajudas da Feira passaram a servir a qualquer jogo com fases. O progresso já feito na Feira é mantido.
- **Conferido:** testes, tipos, lint e formatação; partida inteira jogada no navegador e aceita pelo servidor, em 384 px, e telas e efeitos também em 320 px; Feira revista. A dificuldade foi medida só com jogador automático.
- **Com** migration `0061_baloes_fases`; sem parâmetro novo e sem APK novo. **Enviado à `main`** em 28/12/2026, com autorização do dono, só esta entrega. **Pendente:** teste em celular de verdade e deploy de `ilc-api`, `ilc-worker` e `ilc`.

---

## 28/12/2026 — "Dados inválidos" ao abrir o bairro

- **Relato do dono:** tocar em Abrir o bairro respondia "Dados inválidos". Pediu também uma validação das mecânicas novas e a correção na próxima atualização.
- **Causa:** o servidor exige um motivo em toda mudança de parâmetro (vai para a auditoria), e os botões de administrar não o enviavam. Atingia Abrir e Pausar o bairro, liberar obra para votação e Abrir e Fechar o comércio do porto. Nenhum dado foi alterado.
- **Corrigido:** toda tela grava parâmetro por `saveSetting(key, value, reason)`, em `apps/web/src/admin-settings.ts`, onde o motivo é obrigatório. O botão registra o que fez, por exemplo "Tela do bairro: Bairro aberto".
- **Conferido no navegador, com servidor e banco locais:** bairro (abrir, pausar, votar, entregar material, trabalhar, cancelar obra, recados), porto, trem, aeroporto, enfeites, empresa (receita, ciclo, máquinas, ampliação, cota do dia), ocorrências, votação de pesquisas, Quiz Constitucional, começo de partida da Feira, manutenção e importação das provas. As outras telas foram abertas uma a uma. Nenhum outro erro do servidor apareceu.
- **Sem** migration, parâmetro novo ou APK novo. **Enviado à `main`** em 27/12/2026 (22h16), com autorização do dono, só esta entrega. **Pendente:** deploy de `ilc`. Até lá, dá para ligar em Configuração, com `town.open` e `trade.open` em 1.

---

## 28/12/2026 — Avaliação nota 8 da Alpha conferida no jogo

- **Pedido do dono:** validar se os comentários da avaliação de 25/12/2026 já foram corrigidos.
- **Já corrigido antes:** contratar dá lucro, preços de venda e lucro por dia maiores ([doc 46](46_PLANO_FUNCIONARIOS_E_PRECOS.md)); preço sugerido, prévia e prazo nos anúncios ([doc 14](14_EMPRESAS_E_MERCADO.md), seções 14 e 15).
- **Corrigido agora:** o botão Missões mostra quantas recompensas esperam, e o número do menu some logo depois do resgate. O cabeçalho sumia ao rolar qualquer tela longa, e o texto passava por baixo da barra do celular: `#root` tinha altura fixa.
- **Não corrigido:** o ritmo das carreiras segue o mesmo (no mínimo 54 dias até a última patente) e não há salário de carreira, só a missão de Đ100 por dia.
- **Conferido:** resgate de uma missão de verdade e a tela das respostas, no navegador, em 384 px.
- **Depois:** o dono pediu o novo ritmo e o salário, nas duas entradas seguintes.

---

## 28/12/2026 — Última patente em 30 dias

- **Pedido do dono:** reduzir o tempo das últimas patentes para chegar à última em 30 dias jogados.
- **Feito:** dias mínimos de 3, 7, 14 e 30 para 3, 7, 8 e 12 (total de 54 para 30), em todas as carreiras, a militar também. O banco em uso muda sozinho uma vez, com auditoria, por `applyCareerPace` ([doc 21](21_CARREIRAS_E_XP.md)).
- **Não mudou:** XP, missões, exame e vagas. Leitura escolhida: 30 dias corridos, para quem joga todo dia.

---

## 28/12/2026 — Salário diário das carreiras

- **Pedido do dono:** salário passivo por patente; valores por carreira, com Đ500 na última patente da que mais paga e cerca de Đ400 nas outras.
- **Feito:** tabela por carreira e patente, pagamento diário pelo Tesouro, linha na tela de Carreiras e IR sobre o salário ([doc 21](21_CARREIRAS_E_XP.md)). Sem migration e sem APK novo.
- **Decisões tomadas na entrega (o dono pode mudar):** a distribuição entre as carreiras, um salário só por pessoa (o maior) e pausa depois de 7 dias sem abrir o jogo.
- **Enviado à `main`** com autorização do dono, junto com a última patente em 30 dias e as duas correções de tela da avaliação.
- **Pendente:** ele implantar `ilc-api`, `ilc-worker` e `ilc`, nessa ordem.

---

## 28/12/2026 — Acertou ou errou na hora também em provas, Copa e desafios

- **Pedido do dono:** o mesmo retorno dos quizzes em tudo que tem formato de quiz ou prova. Substitui a escolha anterior de deixar provas, exame e Copa com o resultado só no fim.
- **Feito:** prova de ingresso, exame de promoção, Copa, Análise de Dados, Despacho e os três desafios do Conflito mostram o resultado a cada resposta; a Biblioteca ganhou o mesmo visual ([doc 10](10_MINI_JOGOS.md), Correção na hora).
- **Regras que mudaram junto:** a prova tem 30 s por pergunta no lugar de 5 minutos no total; ver um resultado e sair gasta a tentativa; quem sai no meio da Copa ou de um desafio entrega o que respondeu; o desempate da Copa não conta a leitura.
- **Risco registrado:** com o gabarito na hora, quem já fez a Copa pode contar respostas a quem ainda não fez ([doc 31](31_COPA_DE_INTELIGENCIA.md)).
- **Conferido:** testes novos no servidor; as oito telas vistas no navegador, a prova e a Biblioteca a 320 px.
- **Sem** migration, parâmetro novo, APK novo ou mudança de prêmio. **Enviado à `main`** em 28/12/2026, com autorização do dono, só esta entrega. **Pendente:** deploy de `ilc-api`, `ilc-worker` e `ilc`, nessa ordem.

---

## 28/12/2026 — Feira Nacional: primeiras fases mais fáceis

- **Pedido do dono:** as pontuações exigidas nos primeiros níveis estavam altas demais.
- **Causa:** os pontos das estrelas tinham saído de um jogador automático que calcula todas as trocas, muito melhor que uma pessoa.
- **Feito:** pontos da 2ª e da 3ª estrela medidos de novo com uma pessoa simulada. Na fase 1, de 5.900 e 9.200 para 2.800 e 3.900. Nas fases 1 a 10 os pedidos também caíram cerca de 20%, e as fases 8 e 10 ganharam 2 jogadas. Nas outras, só os pontos baixaram ([doc 55](55_FEIRA_NACIONAL.md), seção 6).
- **Quem já jogou** recebe as estrelas e ajudas que os pontos guardados já valem.
- **Feirão:** o dono perguntou se as jogadas que sobram compensam. Em 19 fases simuladas, o Feirão rendeu cerca de 350 pontos por jogada, contra 290 de quem seguisse jogando. A regra ficou, e a tela agora diz quantas jogadas sobraram e quantos pontos elas renderam.
- **O prêmio em Đ não mudou.** Com migration `0062_feira_estrelas`; sem parâmetro novo e sem APK novo. **Enviado à `main`** em 28/12/2026, com autorização do dono, só esta entrega. **Pendente:** deploy de `ilc-api`, `ilc-worker` e `ilc`.

---

## 28/12/2026 — Plano dos serviços da cidade, versão 2

- **Pedido do dono:** atualizar o plano dos novos jogos e edifícios, para rever e comentar antes de aprovar.
- **Feito:** PDF de 19 páginas, com uma página do que mudou ([doc 57](57_PLANO_SERVICOS_DA_CIDADE.md)). Quem era polícia ou bombeiro mantém o salário, e as quatro etapas vão em sequência. Nada foi programado.
- **Pendente:** a resposta do dono.

## 28/12/2026 — Instalar no iPhone com o mínimo de esforço

- **Pedido do dono:** simplificar e automatizar a instalação para quem usa iPhone.
- **Limite:** a Apple não deixa um site se instalar sozinho nem por um botão. Ficou automático o que vem antes e depois dos toques.
- **Feito:** passos com desenhos para cada navegador, botão para sair de outros aplicativos para o Safari, botão fixo no login e em Mais, "Já instalei" e entrada automática no ícone para quem instala já conectado ([doc 05](05_FASE1_IDENTIDADE_CARTEIRA.md), seção 5).
- **Defeito corrigido junto:** Safari e ícone usavam a mesma sessão, e um derrubava o outro.
- **Conferido:** teste novo no servidor e telas no navegador simulando iPhone. **Sem** migration, parâmetro novo ou APK novo.
- **Enviado à `main`** em 28/12/2026, com autorização do dono, só esta entrega. **Pendente:** deploy de `ilc-api` e `ilc`, nessa ordem, e o teste num iPhone de verdade.

---

## 28/12/2026 — Código pelo WhatsApp ao entrar com o celular

- **Relato do dono:** entrando com o e-mail, o código chega pelo WhatsApp; entrando com o celular, não chega. O WAHA, portanto, está funcionando.
- **Falha repetida em teste:** número escrito com zero na frente, com 00 55 ou sem o nono dígito não achava a conta. A tela dizia que tinha enviado, e nada saía. Com os mesmos números do Perfil, o envio já funcionava. **Confirmado em produção pelo dono:** o Perfil dele tem o número sem o 9; escrito com o 9, nada chegava, e sem o 9 o código chegou.
- **Feito:** o login aceita essas formas e manda o código para o número confirmado; os envios por hora contam juntos; a tela avisa que o celular precisa estar confirmado no Perfil; o log da `ilc-api` registra quando nada foi enviado, sem o número ([doc 05](05_FASE1_IDENTIDADE_CARTEIRA.md), seção 2).
- **Sem** migration, parâmetro novo ou APK novo. **Enviado à `main`** em 28/12/2026, com autorização do dono, só esta entrega. **Pendente:** deploy de `ilc-api` e `ilc`, nessa ordem.

---

## 28/12/2026 — Instalação no iPhone comparada com a do ZenSpace

- **Pergunta do dono:** ter no ILC, só no iPhone, a instalação direta que o ZenSpace oferece. O Android fica como está.
- **Achado:** o ZenSpace instala com um toque só no computador e no Android. No código dele, o iPhone também recebe um passo a passo, porque o Safari não oferece essa instalação a nenhum site.
- **Feito:** o que o guia dele tinha a mais veio para o ILC: seta apontando para a barra do Safari, espaço para a barra que flutua no iOS 26 e o lembrete de deixar "Abrir como App da Web" ligado ([doc 05](05_FASE1_IDENTIDADE_CARTEIRA.md), seção 5). Sem migration, parâmetro novo ou APK novo.
- **Enviado à `main`** em 28/12/2026, com autorização do dono, só esta entrega. **Pendente:** deploy de `ilc-api` e `ilc`, nessa ordem, e o teste num iPhone de verdade.

---

## 28/12/2026 — Serviços da cidade aprovados; etapa 1 pronta

- **Decisão do dono:** "pode seguir" ao plano dos serviços da cidade, com as dez recomendações.
- **Feito:** aviões diferentes em cada nível do aeroporto, também o da faixa, e publicações automáticas do governo no Feed, com foto e "Ver no mapa" ([doc 57](57_PLANO_SERVICOS_DA_CIDADE.md), etapa 1).
- **Onde:** `world/aircraft.ts`, `core/gov-posts.ts`, `shared/gov-posts.ts` e `art/posts` (67 fotos). Migration `0063_feed_automatico`; parâmetro `feed.auto_posts`. Sem APK novo.
- **Pendente:** autorização para a `main`; depois, deploy de `ilc-api`, `ilc-worker` e `ilc`, nessa ordem.

---

## 28/12/2026 — Etapa 2 dos serviços da cidade: jogos e Chamados abertos a todos

- **Decisão do dono:** acabar com as carreiras de polícia e bombeiros e abrir os jogos delas (plano aprovado, [doc 57](57_PLANO_SERVICOS_DA_CIDADE.md)).
- **Feito:** quatro jogos viraram mini jogos comuns; as ocorrências viraram Chamados, que qualquer cidadão atende; quem servia escolhe uma carreira civil para levar o XP e mantém o salário até a nova patente pagar mais.
- **Escolha nossa:** quem serviu nas duas leva tudo para uma carreira só; o salário continua mesmo antes da escolha; o título "Serviu como" aparece só para a própria pessoa.
- **Onde:** `core/career-change.ts`, `core/incidents.ts`, `core/career-salary.ts`, `CareerMove.tsx` e `Incidents.tsx`. Migration `0064_fim_policia_bombeiros`. Sem APK novo.
- **Pendente:** autorização para a `main`; depois, deploy de `ilc-api`, `ilc-worker` e `ilc`, nessa ordem, com a manutenção ligada.

---

## 28/12/2026 — Etapa 3 dos serviços da cidade: coleta e saúde

- **Feito:** duas obras (Central de Reciclagem e Pronto-socorro), quatro mini jogos (Coleta Nacional, Separação Certa, Plantão Médico e Raio-X), quatro Chamados e os veículos nas ruas ([doc 57](57_PLANO_SERVICOS_DA_CIDADE.md), etapa 3). O popup do Mundo não entra mais embaixo dos botões do alto.
- **Escolha nossa:** os quatro jogos abrem para todos já no deploy, sem esperar as obras; a Saúde também chama pelo Posto e pelo Hospital.
- **Onde:** `shared/arcade`, `shared/incidents.ts`, `shared/town.ts`, `web/src/arcade` e `world/service-models.ts`. Migration `0065_coleta_e_saude`. Sem APK novo.
- **Pendente:** autorização para a `main`; deploy de `ilc-api`, `ilc-worker` e `ilc`, nessa ordem, com a manutenção ligada; conferir os lugares no mapa de produção e jogar num celular de verdade.

## 2026-12-28 — Etapa 4 dos serviços da cidade: ônibus e táxi

- **Feito:** duas obras (Terminal de Ônibus e Ponto de Táxi), quatro mini jogos (Linha do Bairro, Ponto a Ponto, Siga a Indicação e Troco Certo), quatro Chamados e os ônibus e táxis nas ruas ([doc 57](57_PLANO_SERVICOS_DA_CIDADE.md), etapa 4). Com ela, as quatro etapas do plano estão prontas.
- **Escolha nossa:** as duas obras somam em Lazer, porque o bairro não tem índice de transporte; o Troco Certo usa dinheiro de brincadeira.
- **Conferido:** jogos jogados no navegador, prédios e veículos vistos no mapa, todos os testes e duas simulações de 45 dias.
- **Onde:** `shared/arcade`, `shared/incidents.ts`, `shared/town.ts`, `web/src/arcade` e `world/life.ts`. Migration `0066_onibus_e_taxi`. Sem APK novo.
- **Pendente:** autorização para a `main`; deploy de `ilc-api`, `ilc-worker` e `ilc`, nessa ordem, com a manutenção ligada; conferir os quatro lugares no mapa de produção e jogar num celular de verdade.

## 2026-12-28 — Serviços da cidade na main

- **Decidido (dono):** "pode subir na main por favor", para as quatro etapas do [doc 57](57_PLANO_SERVICOS_DA_CIDADE.md).
- **Pendente:** deploy de `ilc-api`, `ilc-worker` e `ilc`, nessa ordem, com a manutenção ligada (migrations 0063 a 0066, sem APK novo); conferir os quatro lugares no mapa de produção e jogar num celular de verdade.

## 2026-12-29 — Plano da cidade com um bloco por cidadão

- **Pedido (dono):** evoluir o Mundo para um centro público com um bloco por cidadão em volta, visitas, expansão, índices em dois níveis e roadmap de evolução, personalização e retenção, no ritmo de Simpsons Tapped Out e sem história. Perguntas primeiro, plano depois.
- **Decidido (dono):** centro de 4 × 2 quadras; bloco de uma quadra inteira; os dois crescem; região é o bloco de cada um; tudo o que existe vai para o bloco do dono. A lista completa está no [doc 58](58_PLANO_CIDADE_POR_BLOCOS.md).
- **Feito:** PDF de 30 páginas com cenas 3D, telas e sete etapas; geradores em `scripts/prototipos` (`blocos*`, `pdf-blocos.mjs`). Nada mudou no jogo.
- **Pendente:** o dono aprovar as dez escolhas da última página. Sem isso, nenhuma etapa começa.

## 2026-12-29 — Versão 2 do plano da cidade por blocos

- **Decidido (dono):** o bloco rende até Đ50 por dia, fora do teto de Đ300; o bloco inteiro abre em até um mês; uma etapa por vez, com testes; porto e aeroporto aumentam com a cidade; estilo por prédio; mais 30 enfeites para o bloco e 30 por temporada; só carrega o bloco de quem a pessoa segue.
- **Feito:** PDF com 39 páginas e 60 enfeites desenhados (`blocos-enfeites.ts` e `blocos-junina.ts`). Nada mudou no jogo.
- **Pendente:** quatro respostas do dono ([doc 58](58_PLANO_CIDADE_POR_BLOCOS.md), seção 2) e a simulação com Đ50 por dia antes de ligar a coleta.

## 2026-12-29 — Versão 3 do plano da cidade: ilhas, pontes e carregamento

- **Decidido (dono):** separar os jogadores em ilhas ligadas por pontes estaiadas, como em Nova York; comentar o PDF antes de liberar o código. Ele avisou que o S25 Ultra dele não serve de medida de desempenho.
- **Feito:** PDF com 45 páginas, com todas as cenas da cidade refeitas em ilhas (`blocos-pontes.ts`) e a comparação dos jeitos de carregar. Nada mudou no jogo.
- **Proposto:** aproximar no celular forte, tocar no simples, com escolha automática e cópia pronta no servidor ([doc 58](58_PLANO_CIDADE_POR_BLOCOS.md), seção 2.1).
- **Esclarecido (pergunta do dono):** carros e moradores andam em todas as ilhas e pontes, não só no centro. A página já está no gerador e entra na próxima versão do PDF.
- **Pendente:** cinco respostas do dono e um Android simples para testar a etapa 1.

## 2026-12-29 — Plano do Conflito mais interativo

- **Pedido (dono):** mais coisas para fazer e sentir na aba Conflito: tropas em movimento, árvore maior no estilo de Hearts of Iron, motivo para gastar recursos, tutorial, batalha com visão do campo e objetivos, e treino de tropas.
- **Decidido (dono):** cada jogador tem a sua tropa; batalha ao vivo com pausa; começa como Soldado; contra o computador, com convite opcional e aviso no celular.
- **Feito:** PDF de 32 páginas com cenas 3D, telas, 45 habilidades e seis etapas ([doc 59](59_PLANO_CONFLITO_INTERATIVO.md)); geradores em `scripts/prototipos` (`conflito*`, `pdf-conflito.mjs`). Nada mudou no jogo.
- **Pendente:** o dono confirmar os dez pontos do doc 59, seção 2, e autorizar a etapa 1.

## 2026-12-29 — Versão 2 do plano do Conflito

- **Decidido (dono, em comentários no PDF):** compra de recursos para a tropa sem limite por dia, com o dinheiro como limitador; interface da batalha melhor; mais seis objetivos; terrenos diferentes por dentro; quatro linhas em cada caminho da árvore, com habilidades que mudam o jogo.
- **Feito:** PDF com 41 páginas, 12 objetivos, 85 habilidades, seis campos refeitos e a tela da batalha nova ([doc 59](59_PLANO_CONFLITO_INTERATIVO.md)). Peças em `conflito-hud.tsx` e `conflito-terrenos.ts`. Nada mudou no jogo.
- **Pendente:** os dez pontos do doc 59, seção 2, as três escolhas nossas da seção 1 e a autorização da etapa 1.

---

## 2026-12-31 — Versão 3 do plano do Conflito: 20 ideias

- **Pedido (dono):** gerar mais ideias para aprimorar o Conflito e remontar o PDF.
- **Feito:** PDF com 55 páginas em três partes; 20 ideias com um desenho cada, sendo 12 novas; páginas de perto do pelotão com história, dos seis coronéis, da operação da semana e da província reconstruída; folha para marcar as ideias ([doc 59](59_PLANO_CONFLITO_INTERATIVO.md), seção 3). Cenas em `conflito-ideias.ts`. Nada mudou no jogo.
- **Mudança sugerida:** a primeira batalha vem antes do quartel.
- **Pendente:** quais ideias entram, a ordem das etapas, os dez pontos e a autorização para programar.

---

## 2027-01-01 — Conflito: versão 4 do plano e o novo conceito de jogo

- **Pedido (dono):** atualizar o guia do Conflito com ideias para Marinha e Aeronáutica; fazer outro documento aplicando o texto "Nação Digital, novo conceito de jogo"; destrinchar as ideias da versão 3. Sem ilhas de cidadãos no mapa. A parte administrativa fica para um plano próprio, depois.
- **Feito:** versão 4, com 81 páginas ([doc 59](59_PLANO_CONFLITO_INTERATIVO.md)), e um segundo PDF, com 23 páginas ([doc 66](66_CONFLITO_NO_NOVO_CONCEITO.md)). Premissas de cidade combinadas com o plano do bairro. Cenas em `conflito-forcas.ts`; peças comuns dos PDFs em `pdf-kit.mjs`. Nada mudou no jogo.
- **Pendente:** quais das 28 ideias entram, os 15 pontos do doc 59, os 8 do doc 66 e a autorização para programar.

---

## 2027-01-01 — Dois vídeos para explicar o plano do Conflito

- **Pedido do dono:** um vídeo que explique o PDF do Conflito etapa por etapa, simples, para prender quem tem TDAH, e outro sobre o novo conceito.
- **Feito:** dois vídeos em pé, com narração em português, cenas 3D em movimento, legenda que acompanha a voz e barra de progresso. Música e efeitos são feitos por código, e a voz é a Kokoro, de uso livre.
- **Onde:** os vídeos na pasta do projeto (`conflito-interativo/`); os roteiros e o gerador em `scripts/prototipos/video*`; explicação no doc 59, seção 7.
- **Pendente:** a aprovação do plano (docs 59 e 66). Nada foi programado no jogo.

---

## 2026-12-29 — Pesquisa por aba no lugar do questionário da Alpha

- **Pedido do dono:** pesquisa de satisfação sobre cada aba, com múltipla escolha e espaço para ideias, depois de 10 dias de jogo; tirar o formulário da Alpha.
- **Decidido (dono):** contam os dias em que a pessoa jogou, e a validação é a nota de 0 a 10, por aba e geral, sem prêmio.
- **Feito:** a pesquisa no Início, o painel **Mais → Pesquisa por aba** com a nota geral ao lado da nota da Alpha, e o fim do formulário antigo. As respostas dos testadores continuam guardadas ([doc 60](60_PESQUISA_POR_ABA.md)).
- **Escolha nossa:** cada pessoa responde uma vez, e "Mais" conta como aba.
- **Atenção:** os dias de jogo são gravados desde 22/12/2026, então os primeiros convites saem a partir de 31/12/2026.
- **Onde:** `shared/tab-survey.ts`, `core/tab-survey.ts`, `Survey.tsx` e `SurveyAdmin.tsx`. Migration `0067_pesquisa_por_aba`; parâmetros `survey.tabs_open` e `survey.after_days`. Sem APK novo.
- **Enviado à `main`** em 29/12/2026, com autorização do dono, só esta entrega. **Pendente:** deploy de `ilc-api`, `ilc-worker` e `ilc`, nessa ordem.

---

## 2026-12-29 — Foto do perfil, estoque da casa e avisos que ficam ligados

- **Pedido do dono:** a foto nova demora a aparecer para quem trocou; ver se casa e empresa dividem o estoque; e os avisos do celular se desligam ao atualizar o app.
- **Foto:** o endereço era sempre o mesmo e o aparelho guardava a anterior por até 4 minutos. Agora cada foto tem endereço próprio, a pessoa vê a sua na hora, e a tela do perfil mostra a escolhida antes de o envio terminar. Para os outros, a troca ainda pode levar até 4 minutos.
- **Estoque:** já era compartilhado, sem defeito. A casa usa o estoque das empresas do dono; o que está anunciado à venda não conta. A tela da obra passou a dizer isso ([doc 14](14_EMPRESAS_E_MERCADO.md), seção 11). Regra igual.
- **Avisos:** a escolha passou a ficar na conta e volta sozinha ao abrir o app; se o aparelho perdeu a permissão, o Início oferece ligar com um toque ([doc 36](36_AVISOS_NO_CELULAR.md), seção 7).
- **Conferido:** testes e navegador, com a permissão e o envio simulados. Não foi possível repetir a atualização num celular de verdade.
- **Onde:** `me.ts`, `session.tsx` (`useAvatarSrc`), `push.ts`, `push-resume.ts`, `PushReminder.tsx`. Migration `0068_avisos_lembrados`. Sem APK novo.
- **Enviado à `main`** em 29/12/2026, com autorização do dono, só esta entrega. **Pendente:** deploy de `ilc-api`, `ilc-worker` e `ilc`, nessa ordem; atualizar o app num Android com os avisos ligados.

---

## 2026-12-31 — Jogo aberto por atalho não fechava

- **Relato do dono:** depois do XP diário da carreira militar, o Vigia do Radar ficava "travando e saindo".
- **Causa:** o jogo aberto por atalho (o Treino do Conflito, por exemplo) deixava `#radar` no endereço. Ao fechar, a tela Jogos lia o atalho de novo e reabria o jogo, sem fim. Valia para todo jogo aberto por atalho e não dependia do XP.
- **Feito:** o atalho é lido uma vez e apagado do endereço. Fechar leva a Jogos, e voltar de novo leva à tela de antes ([doc 35](35_LAYOUT_REFINADO.md), seção 4).
- **Conferido:** defeito repetido no navegador antes da correção e ausente depois, com Radar, Campo Seguro, Quiz Constitucional e Feira, pelo voltar do Android (imitado), pelo do navegador, pela seta e por "Sair sem prêmio".
- **Onde:** `takeHash()` em `back.ts` e `router.ts`; `Games.tsx`. Sem migration e sem APK novo.
- **Enviado à `main`** em 31/12/2026, com autorização do dono, só esta entrega. **Pendente:** deploy só do `ilc` e conferir no celular dele.

---

## 2026-12-31 — Travadas no Infiltrados

- **Relato do dono:** trava ao andar e ao iniciar uma ação, com resposta de 40 ms; enviou vídeo.
- **Causa:** não era a rede. A correção de posição entrava inteira num quadro a cada 100 ms, e o atraso era contado a mais. Ao abrir uma tarefa, o mapa disputava a placa de vídeo com a janela (suspeita, a confirmar no celular).
- **Feito:** correção espalhada pelos quadros, mapa em ritmo lento com janela aberta, placas e acessórios prontos no começo, e partida sem refazer a tela a cada segundo ([doc 39](39_PLANO_JOGO_ESPIOES.md), seção 0.10).
- **Conferido:** vídeo medido quadro a quadro, simulação de rede, teste novo que falha no código antigo, e partida com jogadores de teste no navegador.
- **Enviado à `main`** em 31/12/2026, com autorização do dono, só esta entrega. **Pendente:** deploy só do `ilc` e jogar no celular dele.

---

## 2026-12-31 — Obra do bairro e trabalho à vista

- **Pedido do dono:** "ajudar nas obras" e "trabalhar" estão ocultos; fazer uma varredura e aprimorar.
- **Feito:** no Mundo, um botão com o símbolo do governo abre o menu da cidade, com a obra e os atalhos; folha Mais em três grupos; Enfeitar no popup do terreno; trabalhar na obra como próximo passo do Início; a obra no alto das Missões; e a linha Trabalhar hoje no Cidadão ([doc 62](62_MECANICAS_A_VISTA.md)).
- **Decidido (dono):** nada de faixa nem de fila de atalhos por cima do mapa; a obra fica só dentro do menu novo.
- **Escolha nossa:** o botão novo ocupa o lugar do antigo Lugares, que virou um item do menu. O Início não ganhou cartão novo.
- **Onde:** `core/town.ts`, `core/today.ts`, `core/plan.ts`, `CityMenu.tsx`, `ui/WorkDay.tsx`, `shell.tsx`, `World.tsx`, `Town.tsx`, `Careers.tsx` e `Citizen.tsx`. Sem migration e sem APK novo.
- **Main:** enviada em 31/12/2026 com autorização do dono no cartão (só esta entrega).
- **Pendente:** deploy de `ilc-api` e `ilc`, nessa ordem.

---

## 2026-12-30 — Mini jogos melhorados, um por um: protótipo para avaliar

- **Pedido do dono:** analisar cada jogo e melhorar um por um. Depois, no mesmo dia: "faça um protótipo visual para avaliar primeiro".
- **Protótipo:** página jogável com 31 melhorias, montada por `scripts/prototipos/melhorias.mjs`. São os 28 mini jogos em 3D e uma amostra dos quizzes, do Despacho e da Memória, com botões para aprovar, pedir mudança e copiar a avaliação.
- **Na branch, à espera da avaliação:** cinco níveis no lugar de três, escolha entre os níveis já abertos (muda a decisão antiga de que a pessoa não escolhe o nível), estrelas pela nota e uma regra nova por jogo nos níveis 4 e 5. Prêmio e limite de partidas pagas não mudaram. Os Chamados seguem até o nível 3.
- **Pendente:** a avaliação do dono; programar os quizzes, o Despacho e a Memória; atualizar os docs 10, 42, 43 e 57 e as Novidades; autorização para a main. O deploy pede a manutenção ligada, porque partidas abertas guardam o formato antigo.

## 2026-12-31 — Mini jogos: mudanças pedidas na avaliação do dono

- **Pedido.** O dono avaliou os 31 jogos do protótipo: 10 para mudar, 8 aprovados com ajuste e 13 aprovados. Depois pediu um protótipo com as mudanças. A `main` não foi autorizada.
- **Para mudar.** Siga a Indicação (curvas suaves, falas curtas e cartões com a placa), Separação Certa (objeto novo mais lento, lixeira que pisca), Troco Certo (valores inteiros e barra da soma), Dados da Nação (número no pé da barra), Carga Encaixada (sombra verde ou vermelha, Desfazer e explicação da caixa frágil), Preço Justo (previsão e melhor preço do dia), Mistura Certa (marcas na ordem do teste), Ponte Firme (botão Dica e 4 testes), Mesa do Banco (visual) e Vigia do Radar (aviso no centro).
- **Com ajuste.** Posto de Fronteira (dois retratos iguais lado a lado), Mestre de Obras (festa no encaixe perfeito), Rota da Carga (medidor em `cargaRisk`, com a mesma conta do dano), Siga as Pistas (`pistasMaybe`: um lugar só em qualquer leitura), Trânsito Livre (veículos sem encostar), Água na Fumaça (focos em levas e mangueira que desliga) e Coleta Nacional (mais fácil).
- **Volta de nível.** `offerLevel()` em `packages/shared/src/arcade/base.ts`: três derrotas seguidas no nível oferecem o anterior, em todos os mini jogos. Nada que já abriu se fecha.
- **Situação.** Avaliado pelo dono no mesmo dia; veja a entrada seguinte.

## 2026-12-31 — Mini jogos: aprovados e programados

- **Decidido (dono):** tudo aprovado, menos os números dos Dados da Nação, grandes demais. "Pode seguir pra desenvolvimentos".
- **Feito:** números menores nas barras; quizzes que não repetem pergunta recente e Quiz Diário com 100 perguntas; Despacho com papel, carimbo, 38 casos e a resposta "Falta documento"; Memória com cartas que viram, cores e trocas de lugar. Despacho e Memória ganharam os cinco níveis ([doc 63](63_NIVEIS_DOS_MINI_JOGOS.md)).
- **Achado nas telas e corrigido:** o papel do pedido anterior ficava acima do novo; em tela baixa, a partida abria rolada; e os cinco níveis passavam da margem em 320 px.
- **Escolhas nossas:** doc 63, seção 8.
- **Onde:** `core/minigames.ts`, `core/seen.ts`, `core/arcade.ts`, `core/careers.ts`, `shared/memoria.ts`, `shared/minigames.ts`, `Minigame.tsx` e `Dados.tsx`. Sem migration e sem APK novo.
- **Enviado à `main`** em 31/12/2026, com autorização do dono, só esta entrega.
- **Pendente:** deploy de `ilc-api`, `ilc-worker` e `ilc`, com a manutenção ligada; teste em celular; imagens novas dos emblemas da Memória, na próxima etapa.

## 2026-12-31 — Mini jogos: "Bom", "Quase" e "Perfeito"

- **Pedido do dono:** quando a pessoa não fizer perfeito, mostrar um meio-termo nos jogos em que for possível, para aumentar a busca pelo perfeito.
- **Feito:** aviso na jogada em 12 jogos e título em mais degraus no fim de todas as partidas, com quanto falta para o perfeito ([doc 45](45_MICROINTERACOES.md)). Nota e prêmio não mudaram.
- **Conferido:** telas em 384 e 320 px e toques ao acaso nos 28 jogos, no nível 5, sem erro. A rodada de toques ao acaso da entrega anterior abriu sempre o Mestre de Obras, por falha do roteiro de teste; esta foi a primeira que passou por todos.
- **Onde:** `arcade/praise.ts`, 12 telas de `arcade`, `finale-rules.ts` e `PhaseMap.tsx`. Só o site: sem API, sem migration e sem APK novo.
- **Enviado à `main`** em 31/12/2026, com autorização do dono, só esta entrega.
- **Pendente:** deploy do `ilc`; teste em celular.

## 2026-12-31 — Sons novos dos mini jogos

- **Pedido do dono:** perguntou se os sons precisavam de revisão e, com a lista em mãos, pediu para criá-los.
- **Feito:** som próprio para "Quase!", "Foi por pouco", "Bom", "Quase perfeito" e "Perfeito"; acertos seguidos sobem de tom; cada jogo acerta com o seu material; tique nos últimos segundos; carimbo, erro, encaixe e desabamento mais fortes no celular; oito fundos novos e motor em mais quatro jogos ([doc 44](44_SONS.md), seção 8).
- **Corrigido junto:** a Mesa do Banco mostrava "Bom!" e tocava o som de erro nas notas de 60 a 79.
- **Onde:** `sound/hits.ts`, `effects.ts`, `ambient.ts`, telas de `arcade`, `rounds.tsx` e `Minigame.tsx`. Só o site: sem API, sem migration e sem APK novo.
- **Conferido:** volume medido em simulação de alto-falante pequeno e toques ao acaso nos 30 jogos, sem erro. Ninguém ouviu ainda em celular.
- **Enviado à `main`** em 01/01/2027, com autorização do dono, só esta entrega.
- **Pendente:** deploy do `ilc`; teste em celular.

## 2027-01-01 — Bairro sem ilhas e novo conceito de jogo (planos)

- **Pedido do dono:** atualizar o guia do bairro: sem ilhas, com lotes no próprio mundo, e o cidadão escolhe um bloco de 1 × 2, 3 × 3 ou 10 × 15; para aumentar, vende o atual e compra outro. Depois, um documento novo com o texto "Nação Digital: novo conceito de jogo" aplicado às cidades. A parte administrativa fica para um plano separado.
- **Feito:** versão 4 do guia ([doc 58](58_PLANO_CIDADE_POR_BLOCOS.md), 49 páginas) e o plano das cidades ([doc 65](65_NOVO_CONCEITO_CIDADES.md), 25 páginas).
- **Escolhas nossas, a confirmar:** preços e regras da troca (doc 58, seção 2); número de cidades, fases, administração e empresas automáticas (doc 65, seção 2).
- **Onde:** `scripts/prototipos` e `docs/prototipo`. Nenhum código do jogo mudou.
- **Pendente:** respostas do dono. Código não autorizado.

## 2027-01-01 — Vídeos do bairro e do novo conceito

- **Pedido do dono:** um vídeo animado das mudanças do bairro e outro do novo conceito, com o bairro novo dentro dele.
- **Feito:** dois vídeos verticais, com dez cenas 3D cada, voz, legendas e música ([doc 58, seção 6](58_PLANO_CIDADE_POR_BLOCOS.md)).
- **Onde:** `scripts/prototipos` (`video-blocos.mjs`, `blocos-video.ts`, `conceito-video.ts`, `textos-video.mjs`). Nenhum código do jogo mudou.
- **Pendente:** comentários do dono. Os valores seguem a confirmar.


## 2026-12-30 — Plano da aba Governo

- **Pedido do dono:** otimização, melhorias e evoluções da aba Governo. Lido como plano para aprovar.
- **Decidido (dono):** o governo anda sozinho toda semana, com pausa; o povo vota só em obras e pesquisas; ministros nomeados por ele; participar rende medalhas e títulos, sem Đ.
- **Feito:** PDF de 17 páginas e plano técnico em cinco etapas ([doc 61](61_PLANO_ABA_GOVERNO.md)). Nada mudou no jogo.
- **Pendente:** aprovação do dono e oito pontos a confirmar.

---

## 2027-01-02 — Plano único: bairro, Conflito refinado e Alto Comando

- **Pedido do dono:** um PDF visual que junte o bairro, o Conflito refinado e o Alto Comando com os ministérios; depois da validação, um guia em `.md`.
- **Decidido (dono):** tropa só com Democratas e com limite por patente; imposto 40/25/35 como proposta inicial. Como se chega ao Alto Comando, ele explicou depois (abaixo).
- **Feito:** PDF de 43 páginas, com 12 pontos a confirmar ([doc 67](67_PLANO_UNICO.md)). As branches dos planos do bairro, do Conflito e do Governo foram juntadas nesta.
- **Retorno do dono, no mesmo dia:** gostou bastante do Conflito até a versão 4; o estranho foi o encaixe com o novo conceito. Pediu para rever os planos mais recentes e disse que o PDF pode ser grande.
- **Decidido (dono), 22:30:** o Alto Comando tem um definido por ele no `.env`, outros tornados pela administração e uma parte por eleição. Entrou no plano com cadeiras, prazos e passo a passo, tudo a confirmar.
- **Versão 2 do PDF (118 páginas):** a versão 4 do Conflito entra inteira, só com os dois ajustes dele (treino só com Democratas e limite por patente). Saiu o encaixe do doc 66.
- **Pedido do dono, 22:49:** versão 3 com chat de seguidores e amigos, chat do esquadrão e mais visibilidade para os esquadrões. Entrou como Parte 4 do PDF, agora com 130 páginas e 36 pontos a confirmar.
- **Pendente:** ele vai revisar e comentar. Nada foi programado, e a `main` não foi autorizada.

## Próximos passos (em ordem)

1. Colocar o login nativo com Google no APK.
2. Fase 5, continuação (plano em `docs/16_PLANO_FASES_5_E_6.md`): crescimento da população virtual. Já entregues: quizzes da Escola, aceleradores, obras no terreno, empresas (cadeia agrícola), Mercado Nacional e tributos IC/ILE.
3. Fases 3 e 4 conforme o roadmap: Feed; Governo, ILC 2.0 e carreiras.
