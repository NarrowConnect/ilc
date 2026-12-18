# 13 — Obras no terreno e aceleradores

Primeira entrega da Fase 5 com **tempo real**: o cidadão constrói no próprio terreno (CNP), a obra leva horas de verdade e os **aceleradores** ganhos nos quizzes encurtam a espera. Entregue em 18/12/2026, a partir das decisões do dono do mesmo dia ([doc 12](12_QUIZZES_E_ACADEMIA.md), seção 6).

## 1. Regras

### Aceleradores

- **Unidade:** a *parcela*. Uma parcela tira **1/15 da duração original** da obra (`accelerators.parcel_divisor` = 15).
- **Teto por obra:** no máximo **5 parcelas**, ou seja, 1/3 da duração (`accelerators.max_parcels_per_project` = 5). É a regra do PDF.
- **Tipos:**
  - `universal`, que vale em qualquer projeto;
  - `construcao`, `producao`, `pesquisa` e `producao_militar`, que valem só na própria área.

  A obra no terreno aceita `construcao` e `universal` (`kindFitsArea`).
- **De onde vêm hoje:** o **Quiz Constitucional** (Escola) paga 1 acelerador universal por acerto, na primeira partida do dia. Os outros tipos vêm depois, com o Quiz Profissional, as missões e as carreiras.
- **Não são dinheiro.**
  - Ficam num inventário próprio (`accelerator_entries`), fora do ledger. Não se vendem e não aceleram combate.
  - O inventário é append-only: entrada positiva é ganho e negativa é uso.
  - Um trigger bloqueia update, delete e truncate.
  - O saldo é a soma das entradas.
- **Uso:** sob advisory lock `accelerators:<usuário>`. O saldo não fica negativo nem com dois cliques ao mesmo tempo. Cada uso tem chave idempotente.

### Obras no terreno

- **Níveis:** vêm do setting `cnp.build_levels`, que é `ilustrativo`. O admin edita na tela **Configuração** (Perfil → Administração), com um editor próprio por nível ([doc 06](06_FASE2_MOTOR_RECOMPENSAS.md#tela-de-configuração-admin)).

  | Nível | Nome | Custo | Duração |
  |---|---|---|---|
  | 1 | Casa simples | Đ500 | 6 h |
  | 2 | Casa média | Đ1.500 | 24 h |
  | 3 | Casa grande | Đ4.000 | 72 h |

- **Começar:**
  - só no próprio terreno, já posicionado no mapa, um nível por vez e uma obra aberta por terreno (índice único parcial);
  - o custo sai da carteira para o **Tesouro**, com motivo `construction` no ledger;
  - a obra fica `em_obra` com `finish_at` = início + duração.
- **Acelerar:** `finish_at` = início + duração − redução, e a redução é `floor(duração × parcelas / 15)`. Se o novo prazo já passou, a obra conclui na hora.
- **Concluir:**
  - o job `cnp.complete_builds` do worker roda a cada minuto e conclui as obras vencidas (`FOR UPDATE SKIP LOCKED`);
  - `GET /builds` também conclui as do próprio usuário, para a tela não esperar o job;
  - ao concluir, o terreno sobe de nível (`plots.level`) e fica com status `construido`.
- **Auditoria:** `plot.build_started` e `plot.build_completed`.

## 2. Telas

- **Mundo:**
  - o popup do próprio terreno ganhou **Construir**, que vira **Obra** quando há obra aberta;
  - o botão abre a tela completa, na aba Informações;
  - no mapa, a obra aparece como **andaime** e o terreno construído como **casa**, que cresce com o nível.
- **Meu terreno → Informações:**
  - o cartão do nível e o próximo nível, com custo e duração;
  - **Começar obra**, com confirmação;
  - durante a obra:
    - a barra de progresso sobre a duração original, em que o que os aceleradores tiraram conta como andado;
    - a contagem regressiva;
    - a escolha do tipo e das parcelas;
    - **Usar e tirar X**.
  - Se a obra acabou depois que o mapa carregou, a tela avisa o mapa e ele recarrega.
- **Carteira → Aceleradores:** saldo por tipo e histórico de ganhos e usos.

| Popup | Tela da obra | Obra em andamento | Andaime no mapa |
|---|---|---|---|
| ![Popup](assets/fase5/pop.png) | ![Começar](assets/fase5/obra-tela.png) | ![Andamento](assets/fase5/obra-progresso.png) | ![Andaime](assets/fase5/obra-mapa.png) |

| Obra concluída | Casa no mapa | Carteira: aceleradores |
|---|---|---|
| ![Concluída](assets/fase5/obra-concluida.png) | ![Casa](assets/fase5/obra-casa-mapa.png) | ![Aceleradores](assets/fase5/carteira-acel.png) |

## 3. API

| Rota | O que faz |
|---|---|
| `GET /api/v1/accelerators` | `{ balance, history }`: saldo por tipo e as últimas entradas. |
| `GET /api/v1/builds` | `{ levels, plots, accelerators }`. Cada terreno vem com `level`, `levelName`, `placed`, `current` (obra aberta com `baseSeconds`, `reducedSeconds`, `parcelsUsed`, `parcelsRoom` e `finishAt`), `next` e `history`. |
| `POST /api/v1/builds` `{ plotId }` | Começa a obra do próximo nível. |
| `POST /api/v1/builds/:id/accelerate` `{ kind, units }` | Usa de 1 a 15 parcelas. Acima do que a obra ainda aceita, recusa com `ACCELERATOR_PROJECT_CAP`. |

Erros, todos em português:

| Rota | Códigos |
|---|---|
| Começar obra | `PLOT_NOT_FOUND`, `PLOT_NOT_PLACED`, `BUILD_IN_PROGRESS`, `MAX_LEVEL`, `INSUFFICIENT_FUNDS` |
| Acelerar | `BUILD_NOT_FOUND`, `BUILD_DONE`, `ACCELERATOR_PROJECT_CAP`, `ACCELERATOR_WRONG_AREA`, `ACCELERATOR_INSUFFICIENT`, `BAD_UNITS` |

## 4. Código

| Parte | Onde |
|---|---|
| Regras puras | `packages/shared/src/accelerators.ts` (`reductionSeconds`, `parcelsRoom`, `kindFitsArea`), `construction.ts` (`buildLevelsSchema`, `formatDuration`) |
| Settings | `packages/shared/src/settings.ts`: `accelerators.*`, `cnp.build_levels`, todos `ilustrativo` |
| Tabelas | `packages/db/src/schema.ts`: `accelerator_entries`, `plot_builds`, `plots.level`, motivo `construction` (migration `0010_quizzes_aceleradores_obras.sql`, com os triggers append-only escritos à mão) |
| Domínio | `packages/core/src/accelerators.ts` (`grantAccelerator`, `useAccelerator`, `acceleratorBalance`), `builds.ts` (`startBuild`, `accelerateBuild`, `completeDueBuilds`, `myBuilds`) |
| API | `apps/api/src/routes/builds.ts` |
| Worker | `apps/worker/src/main.ts`: fila `cnp.complete_builds`, a cada minuto |
| Telas | `apps/web/src/screens/PlotBuild.tsx`, `World.tsx` (popup e detalhe), `Wallet.tsx` (aba Aceleradores) |
| 3D | `apps/web/src/world/models.ts` (`casa_grande`, `obra`, `plotHouseKind`, `plotHouseHeight`), `scene.ts` (casa ou andaime sobre o lote) |
| Testes | `packages/core/src/builds.integration.test.ts`; aceleradores do quiz em `minigames.integration.test.ts`; rotas em `apps/api/src/v1.integration.test.ts` |

## 5. Pendente

- Os valores dos níveis e do divisor seguem **ilustrativos**. Decisão do dono (18/12/2026): ficam assim e o admin ajusta na Configuração quando quiser.
- Melhorias que consomem recursos (Fase 5, com a produção das empresas).
- Obras e produção na empresa (CNE), pesquisa (Fase 6) e produção militar (Fase 7) vão usar a mesma base de aceleradores.
- Aceleradores de área pagos pelo Quiz Profissional e pelas missões.
