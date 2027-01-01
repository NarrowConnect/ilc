# Mini jogos dos prédios do Mundo

Os jogos do app antigo voltam como **mini jogos curtos dentro do Mundo**. Cada um abre por um prédio e usa o motor de recompensas da Fase 2 ([`06`](06_FASE2_MOTOR_RECOMPENSAS.md)).

> **Desde 31/12/2026** os jogos têm cinco níveis, regras novas e escolha de nível. Onde houver diferença, vale o [doc 63](63_NIVEIS_DOS_MINI_JOGOS.md).

## Decisões do dono (17/12/2026)

| Tema      | Decisão                                                                                                                                                                                               |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Conteúdo  | **Banco inicial + admin.** O banco inicial foi escrito a partir de `docs/01`. O admin cria, edita e desativa itens. A geração por IA fica para a Fase 8, com os bots.                                |
| Recompensa | **Tabela atual.** Quiz Đ30 (`rewards.quiz`); Despacho e Memória Đ20 (`rewards.minigame`). O valor é proporcional à nota e só é pago com nota ≥ 60%. O teto diário (Đ120) segue provisório.        |
| Formato   | **Curtas, cerca de 1 min.** Quiz: 5 perguntas × 20 s. Despacho: 5 processos × 45 s. Memória: 8 pares de emblemas em 90 s.                                                                              |

## Mudança de 18/12/2026: dois quizzes na Escola

Decisão do dono: seguir o PDF *Sistema Nacional de Quizzes* ([doc 12](12_QUIZZES_E_ACADEMIA.md)). A Escola passa a ter dois quizzes, e o quiz que existia virou o Constitucional.

| Jogo | Código | Conteúdo | Paga | Partidas que valem por dia |
|---|---|---|---|---|
| **Quiz Diário** | `minigame.quiz_diario` | Conhecimentos gerais: Geografia, História, Português, Matemática, Ciências e Cultura. Banco inicial de 100 perguntas reais (`daily-quiz-bank.ts`) | **Đ10 por acerto** (`rewards.quiz_daily_per_hit`), sem nota mínima; até Đ50 com 5 perguntas | 1 (`limits.quiz_diario_per_day`) |
| **Quiz Constitucional** | `minigame.quiz` | A Constituição fictícia (o banco que já existia) | **1 acelerador universal por acerto**, sem Đ ([doc 13](13_OBRAS_E_ACELERADORES.md)) | 1 (`limits.quiz_constitucional_per_day`) |
| Despacho e Memória | cinco níveis ([doc 63](63_NIVEIS_DOS_MINI_JOGOS.md)) | — | Đ20 × nota, com nota ≥ 60% | sem limite próprio (só o teto diário) |

- **Treino:** depois das partidas que valem no dia, a pessoa pode seguir jogando. A partida é marcada `practice` (`activity_sessions.practice`): não paga Đ nem acelerador, mas conta para a renda complementar do dia. A tela avisa antes ("Partidas que ainda valem hoje") e no resultado (selo "Treino").
- **Teto próprio (decisão do dono, 18/12/2026):** o Quiz Diário tem a fonte `quiz_diario` e o teto `rewards.quiz_daily_cap` (Đ50). **Não conta no teto diário geral** de Đ120: um cidadão pode ganhar até Đ50 no Quiz Diário mais Đ120 nos outros jogos. A tela de início mostra "Ainda pode ganhar hoje neste quiz", e o resultado mostra "Ganho hoje neste quiz".
- As perguntas ganharam `topic` e `difficulty` opcionais (fácil, média, difícil), para a distribuição de dificuldade do PDF.
- No Mundo, o popup da Escola mostra **Jogos** (são dois) e abre a tela do prédio com um cartão por jogo. Prédio de um jogo só segue com **Jogar**.
- No admin, as abas viraram **Quiz Diário**, **Constitucional** e **Despacho**.

| Aba Jogos | Quiz Diário: resultado | Constitucional: resultado |
|---|---|---|
| ![Lista](assets/fase5/lista.png) | ![Diário](assets/fase5/diario-resultado.png) | ![Constitucional](assets/fase5/const-resultado.png) |

## Os três jogos (entrega de 17/12/2026)

| Jogo                  | Prédio            | Código no motor     | Como funciona                                                                                       | Nota                                                     |
| --------------------- | ----------------- | ------------------- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Quiz da Constituição  | Escola Nacional   | `minigame.quiz`     | 5 perguntas sorteadas do banco. As alternativas são embaralhadas a cada partida.                     | acertos × 20                                             |
| Despacho de Processos | Ministério        | `minigame.despacho` | 5 processos com pedido, fatos e a norma que decide o caso. O jogador escolhe deferir ou indeferir.   | acertos × 20                                             |
| Memória dos Emblemas  | Museu Nacional    | `minigame.memoria`  | 16 cartas com os 8 emblemas dos ministérios (`/emblemas/{id}.webp`).                                | 100 até 12 jogadas; −4 por jogada extra; par faltando −12,5 |

- Tempo mínimo: 8 s no Quiz e 12 s nos outros dois. Se o jogador terminar antes, o aparelho espera esse tempo antes de enviar; o servidor recusa partidas rápidas demais (`TOO_FAST`).
- Ao fim, a tela mostra a nota, a recompensa, o ganho do dia contra o teto e, no Quiz e no Despacho, a **correção** com a explicação de cada item.

![Popup da Escola](assets/minijogos/popup-escola.png) ![Início do Quiz](assets/minijogos/quiz-inicio.png)
![Pergunta](assets/minijogos/quiz-pergunta.png) ![Correção](assets/minijogos/quiz-correcao.png)
![Processo do Despacho](assets/minijogos/despacho-processo.png) ![Resultado da Memória](assets/minijogos/memoria-resultado.png)

## Onde entra

- **Mundo:** tocar na Escola, no Ministério ou no Museu abre o popup com **Jogar**. A tela de Informações do prédio também tem o botão. O jogo abre em tela completa (padrão popup → tela completa).
- **Aba Jogos:** lista os três, com o prédio de cada um, "Ver no Mundo" e "Jogar".
- **Admin:** o ícone na aba Jogos abre `/admin/jogos`, o conteúdo dos mini jogos.

## Correção na hora (28/12/2026)

Pedidos do dono: saber se acertou ou errou antes de seguir para a próxima pergunta, primeiro nos quizzes e depois em **tudo que tem formato de quiz ou prova**.

- **Onde:** Quiz Diário, Constitucional e Profissional; prova de ingresso e exame de promoção; Copa; Análise de Dados; Despacho; e os três desafios dos serviços de risco do Conflito. A Biblioteca já corrigia na hora e ganhou o mesmo visual. Os jogos em 3D e a ajuda na cena já mostravam.
- **Tela:** a certa fica verde com ✓, a errada fica vermelha com ✗, e aparecem "Você acertou!", "Você errou" ou "O tempo acabou", a explicação, o som e o botão para seguir. O relógio para. Sem toque, o jogo segue sozinho em 20 s (`QUIZ_READ_SECONDS`). Tela nova de perguntas usa `useRounds` e `Verdict`, de `apps/web/src/screens/rounds.tsx`.
- **Provas e exames:** o tempo total de 5 minutos agora é dividido por pergunta (30 s cada, com 10 perguntas), porque o relógio para na leitura.
- **Servidor:** `POST /sessions/:id/answer` corrige uma rodada e grava a resposta no gabarito da partida (`secretState.given`, sem migration). A primeira resposta é a que vale: nem repetir o pedido nem o envio final a trocam. Cada resposta soma o tempo de leitura ao prazo.
- **Contra trapaça:** ver o primeiro resultado já gasta a partida que vale no dia, a tentativa da prova ou a participação na Copa. Quem sai no meio entrega o que respondeu: na hora, pelo aviso de parar (`POST /sessions/:id/leave`), ao abrir outra partida ou pelo worker, depois do prazo. Prova encerrada rápido demais depois de ver resultados conta como tentativa com nota zero (`onRejected`). No Despacho, como antes, só gasta a partida paga quem recebe. Na Análise abandonada, a pessoa recebe os Đ, mas a pesquisa não ganha pontos, porque o projeto só é escolhido na entrega.
- **Copa:** o desempate usa o tempo de jogo sem a leitura. `POST /sessions/:id/next` avisa que a leitura acabou; o relógio é do servidor e cada correção desconta no máximo 20 s.
- **Sem conexão ou com servidor antigo:** a pergunta segue sem correção, e o resultado sai no fim, como antes.
- Atividade nova com perguntas liga isso por `instantFeedback` em `ActivityDefinition`; se a resposta não for uma de quatro opções, também precisa de `checkRound`.

## Segurança (o servidor manda)

- O gabarito fica em `activity_sessions.secret_state`. A resposta de `POST /activities/:code/sessions` não traz `correct`, `decision` nem `explanation`.
- O cliente envia só `{ answers }` (Quiz), `{ answers }` (Despacho) ou `{ flips }` (Memória). Valor, nota e tempo vêm do servidor.
- Uma resposta malformada é recusada com `BAD_SUBMISSION`. Sem itens ativos suficientes, o jogo avisa com `MINIGAME_NO_CONTENT`.
- **Limitação conhecida da Memória:** o tabuleiro vai para o aparelho, para as cartas virarem na hora. O servidor refaz cada jogada enviada (cartas válidas, sem repetir par já achado), mas um cliente adulterado consegue jogar perfeito. Quem limita o ganho é o tempo mínimo e o teto diário. Se for preciso, uma versão futura vira as cartas pelo servidor, uma jogada por vez.

## Conteúdo e administração

- Tabela `minigame_items` (migration `0009`): `game` (`quiz` | `despacho`), `code` (único, só nos itens do banco inicial), `payload` (jsonb validado por zod), `active`, autor e datas.
- Regras puras e esquemas em `packages/shared/src/minigames.ts`; o banco inicial em `packages/shared/src/minigame-bank.ts` (42 perguntas e 38 processos).
- **A cada subida** do servidor, os itens do banco inicial que faltam entram sozinhos, sem mexer nos editados nem nos desativados (auditoria com ator `system`).
- Rotas de admin (todas vão para `audit_log` com antes e depois):
  - `GET /admin/minigames/items?game=`;
  - `POST /admin/minigames/items` `{ game, payload }`;
  - `PATCH /admin/minigames/items/:id` `{ payload?, active? }`;
  - `POST /admin/minigames/bank`: adiciona do banco inicial só os itens que faltam (não mexe nos editados nem nos desativados).
- Rota pública para o cidadão: `GET /minigames` (título, prédio, rodadas, tempo, nota mínima, recompensa base e se há conteúdo suficiente).
- Uma partida usa 5 itens; a tela de admin avisa quando há menos de 5 ativos.

![Admin: lista](assets/minijogos/admin-lista.png) ![Admin: editar](assets/minijogos/admin-editar.png)

## Código

| Parte                   | Onde                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------ |
| Regras, esquemas, banco | `packages/shared/src/minigames.ts` (`MINIGAMES`, `MINIGAME_REWARD`, `CONTENT_GAMES`), `minigame-bank.ts`, `daily-quiz-bank.ts` |
| Definições e CRUD       | `packages/core/src/minigames.ts` (`registerMinigames`, `loadMinigameBank`…)          |
| Motor                   | `ActivityDefinition.start(rng, { db })` agora pode ser assíncrono (sorteia do banco) |
| API                     | `apps/api/src/routes/activities.ts` (`/minigames`), `routes/admin.ts`, `server.ts`   |
| Telas                   | `apps/web/src/screens/Minigame.tsx`, `Games.tsx`, `MinigameAdmin.tsx`                |
| Testes                  | `packages/core/src/minigames.integration.test.ts`, `apps/api/src/v1.integration.test.ts`, `packages/shared/src/minigames.test.ts` |

## Pendências

- Teto diário definitivo (Đ120 segue provisório).
- Aceleradores: entregues em 18/12/2026 no Quiz Constitucional (universal). Despacho e Memória seguem só com Đ; aceleradores de área vêm com o Quiz Profissional.
- Geração de conteúdo por IA (Fase 8).
