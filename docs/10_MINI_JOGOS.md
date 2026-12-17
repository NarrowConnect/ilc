# Mini jogos dos prédios do Mundo

Os jogos do app antigo voltam como **mini jogos curtos dentro do Mundo**. Cada um abre por um prédio e usa o motor de recompensas da Fase 2 ([`06`](06_FASE2_MOTOR_RECOMPENSAS.md)).

## Decisões do dono (17/12/2026)

| Tema      | Decisão                                                                                                                                                                                               |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Conteúdo  | **Banco inicial + admin.** O banco inicial foi escrito a partir de `docs/01`. O admin cria, edita e desativa itens. A geração por IA fica para a Fase 8, com os bots.                                |
| Recompensa | **Tabela atual.** Quiz Đ30 (`rewards.quiz`); Despacho e Memória Đ20 (`rewards.minigame`). O valor é proporcional à nota e só é pago com nota ≥ 60%. O teto diário (Đ120) segue provisório.        |
| Formato   | **Curtas, cerca de 1 min.** Quiz: 5 perguntas × 20 s. Despacho: 5 processos × 45 s. Memória: 8 pares de emblemas em 90 s.                                                                              |

## Os três jogos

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

## Segurança (o servidor manda)

- O gabarito fica em `activity_sessions.secret_state`. A resposta de `POST /activities/:code/sessions` não traz `correct`, `decision` nem `explanation`.
- O cliente envia só `{ answers }` (Quiz), `{ decisions }` (Despacho) ou `{ flips }` (Memória). Valor, nota e tempo vêm do servidor.
- Uma resposta malformada é recusada com `BAD_SUBMISSION`. Sem itens ativos suficientes, o jogo avisa com `MINIGAME_NO_CONTENT`.
- **Limitação conhecida da Memória:** o tabuleiro vai para o aparelho, para as cartas virarem na hora. O servidor refaz cada jogada enviada (cartas válidas, sem repetir par já achado), mas um cliente adulterado consegue jogar perfeito. Quem limita o ganho é o tempo mínimo e o teto diário. Se for preciso, uma versão futura vira as cartas pelo servidor, uma jogada por vez.

## Conteúdo e administração

- Tabela `minigame_items` (migration `0009`): `game` (`quiz` | `despacho`), `code` (único, só nos itens do banco inicial), `payload` (jsonb validado por zod), `active`, autor e datas.
- Regras puras e esquemas em `packages/shared/src/minigames.ts`; o banco inicial em `packages/shared/src/minigame-bank.ts` (42 perguntas e 22 processos).
- **Na primeira subida** do servidor, com a tabela vazia, o banco inicial é carregado sozinho (auditoria com ator `system`).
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
| Regras, esquemas, banco | `packages/shared/src/minigames.ts`, `minigame-bank.ts`                               |
| Definições e CRUD       | `packages/core/src/minigames.ts` (`registerMinigames`, `loadMinigameBank`…)          |
| Motor                   | `ActivityDefinition.start(rng, { db })` agora pode ser assíncrono (sorteia do banco) |
| API                     | `apps/api/src/routes/activities.ts` (`/minigames`), `routes/admin.ts`, `server.ts`   |
| Telas                   | `apps/web/src/screens/Minigame.tsx`, `Games.tsx`, `MinigameAdmin.tsx`                |
| Testes                  | `packages/core/src/minigames.integration.test.ts`, `apps/api/src/v1.integration.test.ts`, `packages/shared/src/minigames.test.ts` |

## Pendências

- Teto diário definitivo (Đ120 segue provisório).
- Aceleradores pagos por mini jogo (Fase 5).
- Geração de conteúdo por IA (Fase 8).
