# Fase 2 — Motor de recompensas

> **Alpha 1.0 (24/12/2026):** o teto global é de Đ300 por dia e inclui o Quiz Diário e a pesquisa. Onde este texto divergir, vale o [doc 40](40_ALPHA_1_0.md).

Status em 17/12/2026: pronto e testado. Ainda não há nenhum mini jogo: o catálogo de atividades sobe vazio.

## Mudança de escopo

O **Mundo é o jogo principal**. Os jogos do app antigo (Quiz da Constituição, Memória dos Emblemas, Despacho de Processos) não serão portados como estão. Eles viram **mini jogos dentro do Mundo**, num formato ainda em discussão.

Por isso esta fase entregou só a parte que vale para qualquer mini jogo:

- partidas validadas no servidor;
- teto diário;
- renda complementar;
- painel de economia.

A Central de Jogos (tela 04) e as telas de partida e resultado (05 e 06) ficam para quando o Mundo estiver desenhado.

## Regras

| Regra | Como funciona |
|---|---|
| Quem decide o valor | Sempre o servidor: valor-base da Configuração (`rewards.<fonte>`) × nota (0–100). Abaixo da nota mínima (padrão 60) não paga recompensa. Campos como `rewardCents` ou `score` enviados pelo cliente são ignorados. |
| Gabarito | Montado pelo servidor a partir de uma semente aleatória e guardado em `activity_sessions.secret_state`. Nunca vai para o cliente. |
| Relógio | Cada atividade tem tempo mínimo e prazo. Terminar rápido demais encerra a partida como `rejected` (`TOO_FAST`); passar do prazo (+5 s de tolerância) encerra como `expired`. |
| Anti-replay | A partida é travada (`FOR UPDATE`) e só fecha se estiver `open`. A segunda tentativa recebe `409 SESSION_CLOSED`. Começar outra partida da mesma atividade encerra a anterior. |
| Teto diário | `economy.daily_reward_cap` soma todas as fontes (mini jogo, quiz, missão, contrato). O que passa do teto é cortado e registrado como "segurado". Pedidos simultâneos são serializados por uma trava por cidadão, então não furam o teto. |
| Renda complementar | Đ10 (`prbc.complementary_daily`) pela 1ª atividade concluída no dia, mesmo com nota baixa. Chave `prbc:c:{usuário}:{dia}`: paga uma vez por dia. Fica fora do teto. |
| Meta semanal | Dias com atividade na semana, contra `economy.weekly_goal_days` (5). É só indicador: perder um dia não zera nada e não há bônus nem punição por sequência. |
| Registro | Cada decisão fica em `reward_grants` (somente inserção): quanto valeria, quanto foi pago e o lançamento do ledger. |
| Partidas abandonadas | O worker encerra a cada 10 minutos as que passaram do prazo. |

## Parâmetros (Configuração)

| Chave | Valor | Status |
|---|---|---|
| `economy.daily_reward_cap` | Đ120 | **pendente** (provisório, ajustável no admin) |
| `economy.weekly_goal_days` | 5 | ilustrativo |
| `prbc.complementary_daily` | Đ10 | aprovado |
| `rewards.minigame` | Đ20 | ilustrativo |
| `rewards.quiz` | Đ30 | ilustrativo (os quizzes da Escola não usam mais) |
| `rewards.quiz_daily_per_hit` | Đ10 por acerto | ilustrativo |
| `rewards.quiz_daily_cap` | Đ50 por dia, **fora do teto global** | aprovado (18/12/2026) |
| `rewards.mission_professional` | Đ100 | ilustrativo |
| `rewards.contract` | Đ40 | ilustrativo |
| `bcd.initial_issuance` | Đ10.000.000 | **aprovado** |

**Teto próprio por fonte (18/12/2026).** `OWN_CAP_SETTING` em `packages/core/src/rewards.ts` lista as fontes com teto próprio. Hoje só existe `quiz_diario` → `rewards.quiz_daily_cap`. Essas fontes:

- não somam no teto global (`earnedOn` sem fonte as exclui);
- são limitadas só pelo próprio teto (`earnedOn` com a fonte conta só elas).

`GET /minigames` devolve `ownCapCents` e `ownCapLeftCents`.

### Tela de Configuração (admin)

Perfil → Administração → **Configuração (valores do jogo)**, rota `/admin/config` (`apps/web/src/screens/Settings.tsx`).

- Mostra todos os parâmetros de `settings`, agrupados pelo prefixo da chave (Recompensas, Limites diários, Aceleradores, Terrenos e obras…), com busca e o status de cada um (`aprovado`, `ilustrativo`, `pendente`).
- Cada valor aparece na sua unidade: Đ, %, duração ou número. A unidade vem do campo `unit` do catálogo, em `packages/shared/src/settings.ts`.
- Tocar num parâmetro abre a edição:
  - número na unidade certa (Đ com vírgula, % ou segundos);
  - texto;
  - `cnp.build_levels` com um editor por nível (nome, custo em Đ, duração em horas, adicionar e remover o último);
  - os outros objetos em JSON.
- **Motivo obrigatório** (5 letras ou mais). `PATCH /admin/settings/:key` grava o valor e registra o antes e o depois em `audit_log`.
- **Validação dupla:** `validateSettingValue`, em `packages/shared/src/setting-rules.ts`, roda na tela (aviso na hora) e no servidor (erro `SETTING_INVALID`). Ela confere:
  - o mesmo tipo do valor atual;
  - número finito, não negativo e inteiro quando o atual é inteiro;
  - mínimos que protegem regras (divisor dos aceleradores ≥ 1, idade mínima ≥ 18…);
  - o esquema dos níveis de obra.
- Na subida, o seed **atualiza descrição e referência** dos parâmetros que já existem (o texto é do código). Nunca mexe no valor nem no status.

| Lista | Editar um valor em Đ | Editar os níveis das obras |
|---|---|---|
| ![Lista](assets/configuracao/lista.png) | ![Teto](assets/configuracao/editar-teto.png) | ![Níveis](assets/configuracao/editar-niveis.png) |

**Atenção ao orçamento do Tesouro.** Um cidadão que bate todos os tetos todo dia recebe até Đ190 por dia: Đ10 garantida + Đ10 complementar + Đ120 de recompensas + Đ50 do Quiz Diário. Com 1.000 cidadãos nesse ritmo, os Đ10.000.000 duram cerca de 52 dias. Os tributos e o orçamento da Fase 5 é que vão fechar esse ciclo. Até lá, o painel de economia mostra o ritmo de saída. Um novo ato de emissão (admin → emissão) repõe o Tesouro, com motivo registrado.

## API

| Método e rota | Quem | O que faz |
|---|---|---|
| `GET /api/v1/activities` | cidadão | Catálogo de atividades com valor-base e tempos. |
| `POST /api/v1/activities/:code/sessions` | cidadão | Começa uma partida: devolve `sessionId`, o estado público e o prazo. |
| `POST /api/v1/sessions/:id/finish` | cidadão | Corpo `{ "submission": ... }`. Devolve nota, se passou e a recompensa (`grantedCents`, `capped`, `complementaryCents`). |
| `GET /api/v1/rewards/today` | cidadão | Teto, ganho e restante do dia; renda complementar paga ou não; meta da semana. |
| `GET /api/v1/admin/economy?days=14` | admin | Saídas do Tesouro por dia e motivo; recompensas por fonte (valeria / pago / partidas); saldo do Tesouro e total emitido. |

Partida e encerramento têm limite de 30 por minuto por IP.

## Como plugar um mini jogo

Cada mini jogo é uma `ActivityDefinition` registrada no catálogo (`apps/api/src/server.ts`):

```ts
registry.register<{ perguntas: Pergunta[] }, { gabarito: number[] }>({
  code: 'mundo.quiz.constituicao',
  title: 'Quiz da Constituição',
  source: 'quiz',          // define o valor-base: rewards.quiz
  passScore: 60,           // opcional
  minSeconds: 20,          // menos que isso é tratado como automação
  maxSeconds: 300,
  start: async (rng, { db }) => {  // sorteio pela semente; pode ler o banco (desde 17/12/2026)
    const escolhidas = sortear(await bancoAtivo(db), 5, rng);
    return {
      public: { perguntas: escolhidas.map(semResposta) },
      secret: { gabarito: escolhidas.map((p) => p.correta) },
    };
  },
  grade: (secret, submission) => ({ score: acertos(secret.gabarito, submission) * 20 }),
});
```

### Ganchos opcionais (18/12/2026)

| Campo | Para quê |
|---|---|
| `dailyLimitSetting` | Nome do setting com quantas partidas por dia pagam, como `limits.quiz_diario_per_day`. Passado o limite, a partida é **treino** (`practice = true`): não paga Đ nem acelerador, mas conta para a renda complementar. A contagem é feita sob o mesmo advisory lock do teto (`lockUserRewards`). |
| `rewardCents(tx, graded)` | Substitui "valor-base × nota / 100". O Quiz Diário paga acertos × `rewards.quiz_daily_per_hit`; o Constitucional devolve 0. |
| `accelerators(graded)` | Devolve `{ kind, units }` ou nada. O motor grava em `accelerator_entries` com a chave `acc:session:<id>`, uma vez só. |

`grade` pode devolver `hits` além de `score`. O resultado do encerramento (`FinishResult`) ganhou `practice` e `accelerators`. `GET /minigames` mostra `rewardKind`, `perHitCents` e `paidLeft` (partidas que ainda valem hoje).

Os mini jogos reais (Quiz Diário, Quiz Constitucional, Despacho e Memória) estão em `packages/core/src/minigames.ts`; veja [`10_MINI_JOGOS.md`](10_MINI_JOGOS.md).

O mini jogo só monta a partida e corrige a resposta. O motor cuida do resto: relógio, gabarito, anti-replay, teto, ledger, renda complementar e painel.

## Telas

| Início | Painel de economia (admin) | Jogos |
|---|---|---|
| ![Início](assets/fase2/f2-inicio.png) | ![Economia](assets/fase2/f2-economia.png) | ![Jogos](assets/fase2/f2-jogos.png) |

O painel de economia abre por **Perfil → Administração → Painel de economia** (só para admins). No exemplo:

- uma missão de Đ100 foi cortada para Đ70 pelo teto;
- a renda complementar entrou só na 1ª atividade.

## Testes

Testes de core em `packages/core/src/rewards.integration.test.ts` e de API em `apps/api/src/v1.integration.test.ts`.

Os três obrigatórios do roadmap:

- o cliente não consegue escolher o valor: um `rewardCents` enviado é ignorado;
- o teto vale entre modalidades, inclusive com 6 encerramentos simultâneos;
- a renda complementar paga uma vez por dia.

Também cobertos:

- semente determinística;
- gabarito fora da resposta;
- anti-replay;
- partida de outro cidadão;
- tempo mínimo, prazo e resposta malformada;
- expiração pelo worker;
- `reward_grants` imutável;
- painel de economia;
- o ledger continua fechando.

## Pendências

- Desenho do Mundo e dos mini jogos (formato, quais primeiro, onde ficam no mapa).
- Valor final do teto diário e a tabela de recompensas por mini jogo.
- Central de Jogos e telas de partida e resultado, depois do desenho.
