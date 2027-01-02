# Guia de trabalho — Nação Digital (ILC)

Este arquivo é o ponto de partida de qualquer sessão de desenvolvimento neste repositório. Ele diz **como trabalhar**. O **que** foi feito e decidido, em ordem, está em [`docs/09_REGISTRO_DE_ACOES.md`](docs/09_REGISTRO_DE_ACOES.md). Mantenha os dois atualizados a cada entrega ou decisão.

## 1. O projeto em poucas linhas

- Reconstrução do app ILC como **Projeto Nação Digital**, uma simulação nacional da Democracia Gerenciada (DG).
- O universo é fictício. Os Democratas (Đ) são moeda só virtual.
- **O Mundo 3D é o jogo principal.** Os jogos antigos viram mini jogos dentro dos prédios:
  - Despacho no Ministério;
  - Quiz na Escola;
  - Memória no Museu.
- O dono do produto decide. **Pergunte toda dúvida importante antes de seguir.** Isso é instrução permanente do dono. Use perguntas objetivas, com uma opção recomendada.

## 2. Onde está cada coisa

| Precisa de…                                                  | Leia                                                                     |
| ------------------------------------------------------------ | ------------------------------------------------------------------------ |
| Regras de negócio (o que foi decidido no planejamento)       | `docs/01_PROJETO_NACAO_DIGITAL.md`                                       |
| Stack, arquitetura, invariantes, segurança                   | `docs/02_CONTEXTO_DESENVOLVIMENTO.md`                                    |
| Fases, entregas, decisões pendentes                          | `docs/03_ROADMAP_DESENVOLVIMENTO.md`                                     |
| Setup local, Easypanel, variáveis, CI                        | `docs/04_FASE0_SETUP.md`                                                 |
| Deploy no Easypanel, passo a passo e operação                | `docs/11_DEPLOY_EASYPANEL.md`                                            |
| Fase 1 (login, cidadania, carteira, renda)                   | `docs/05_FASE1_IDENTIDADE_CARTEIRA.md`                                   |
| Fase 2 (motor de recompensas)                                | `docs/06_FASE2_MOTOR_RECOMPENSAS.md`                                     |
| Mundo 3D e editor                                            | `docs/07_MUNDO_PILOTO.md`                                                |
| Sistema militar (Fase 7)                                     | `docs/08_DEFESA_SISTEMA_MILITAR.md`                                      |
| Mini jogos (Quiz, Despacho, Memória) e conteúdo              | `docs/10_MINI_JOGOS.md`                                                  |
| Quizzes, Academia, Biblioteca, exames e Copa                 | `docs/12_QUIZZES_E_ACADEMIA.md`                                          |
| Obras no terreno e aceleradores                              | `docs/13_OBRAS_E_ACELERADORES.md`                                        |
| Empresas (CNE), produção e Mercado Nacional                  | `docs/14_EMPRESAS_E_MERCADO.md`                                          |
| Tributos das empresas (IC e ILE) e IPI                       | `docs/15_TRIBUTOS.md`                                                    |
| Orçamento público e Portal da Transparência                  | `docs/17_ORCAMENTO_PUBLICO.md`                                           |
| Estabilidade econômica (inflação, faixas, eventos)           | `docs/18_ESTABILIDADE_ECONOMICA.md`                                      |
| **Retrato geral do app (o que tem e o que falta)**           | `docs/22_ESTADO_ATUAL_DO_APLICATIVO.md` (e `.docx`)                      |
| SIFT (ICF) e SRMC (PMC)                                      | `docs/26_SIFT_E_SRMC.md`                                                 |
| Feed dos cidadãos (posts, moderação)                         | `docs/28_FEED.md`                                                        |
| Modelos 3D de artista (glTF, otimização)                     | `docs/29_MODELOS_3D.md`                                                  |
| Modelo 3D dos guardinhas no modo Conflito                    | `docs/30_MODELO_GUARDA_CONFLITO.md`                                      |
| Copa Nacional de Inteligência                                | `docs/31_COPA_DE_INTELIGENCIA.md`                                        |
| Projetos nacionais                                           | `docs/32_PROJETOS_NACIONAIS.md`                                          |
| Conflito: guerra, comando e serviços militares               | `docs/33_CONFLITO.md`                                                    |
| Plano do dia, próximo passo e fidelização                    | `docs/34_PLANO_FIDELIZACAO.md`                                           |
| Layout: regras visuais e barra de notificações               | `docs/35_LAYOUT_REFINADO.md`                                             |
| Avisos no celular e exportar configurações                   | `docs/36_AVISOS_NO_CELULAR.md`                                           |
| Eventos da Democracia e convocação no grupo                  | `docs/37_EVENTOS_DA_DEMOCRACIA.md`                                       |
| APK, Play Protect e desenvolvedor verificado                 | `docs/38_APK_E_PLAY_PROTECT.md`                                          |
| Jogo dos espiões: plano, etapas e serviço de salas           | `docs/39_PLANO_JOGO_ESPIOES.md`                                          |
| **Alpha 1.0: valores, questionário e checklist**             | `docs/40_ALPHA_1_0.md`                                                   |
| Novos mini jogos: plano por complexidade (proposta)          | `docs/41_PLANO_NOVOS_MINI_JOGOS.md`                                      |
| Novos mini jogos: regras, telas e conferência                | `docs/42_ESTRUTURA_NOVOS_MINI_JOGOS.md`                                  |
| Jogos de carreira: acesso, XP e o que falta                  | `docs/43_JOGOS_DE_CARREIRA.md`                                           |
| Sons: ambiente, momentos, toques e ajustes                   | `docs/44_SONS.md`                                                        |
| Microinterações e sensação de conquista                      | `docs/45_MICROINTERACOES.md`                                             |
| Preços, equipe, níveis e habilidades dos funcionários        | `docs/46_PLANO_FUNCIONARIOS_E_PRECOS.md`                                 |
| Melhorias das empresas: plano e fase 1 programada            | `docs/47_PLANO_MELHORIAS_EMPRESAS.md`                                    |
| **Guia de continuidade (conversa nova começa aqui)**         | `docs/48_GUIA_DE_CONTINUIDADE.md`                                        |
| Miniaturas do bairro, promoção e serviços militares          | `docs/49_PLANO_BAIRRO_E_SERVICOS_MILITARES.md`                           |
| Revisão da experiência do jogador e atalhos do Mundo         | `docs/50_REVISAO_DE_UX.md`                                               |
| Mecânicas à vista: menu da cidade, Mais e trabalho           | `docs/62_MECANICAS_A_VISTA.md`                                           |
| Constituição para ler e hino                                 | `docs/54_CONSTITUICAO_E_HINO.md`                                         |
| Feira Nacional: fases, peças, ajudas e dificuldade           | `docs/55_FEIRA_NACIONAL.md`                                              |
| Balões da Praça e peças comuns dos mapas de fases            | `docs/56_BALOES_DA_PRACA.md`                                             |
| Cinco níveis e regras novas dos mini jogos                   | `docs/63_NIVEIS_DOS_MINI_JOGOS.md`                                       |
| Pesquisa por aba: perguntas, painel e nova rodada            | `docs/60_PESQUISA_POR_ABA.md`                                            |
| Aba Governo: plano à espera de aprovação                     | `docs/61_PLANO_ABA_GOVERNO.md`                                           |
| Serviços da cidade: lixo, saúde, ônibus e táxi (etapas)      | `docs/57_PLANO_SERVICOS_DA_CIDADE.md`                                    |
| Cidade com um bloco por cidadão (plano, a aprovar)           | `docs/58_PLANO_CIDADE_POR_BLOCOS.md`                                     |
| Novo conceito: cidades que vivem (plano, a aprovar)          | `docs/65_NOVO_CONCEITO_CIDADES.md`                                       |
| Conflito mais interativo (plano, a aprovar)                  | `docs/59_PLANO_CONFLITO_INTERATIVO.md`                                   |
| Conflito no novo conceito de jogo (plano, a aprovar)         | `docs/66_CONFLITO_NO_NOVO_CONCEITO.md`                                   |
| **Plano único: bairro, Conflito e Alto Comando (a aprovar)** | `docs/67_PLANO_UNICO.md`                                                 |
| Menu, aba Cidadão e "Para você hoje"                         | `docs/27_NAVEGACAO.md`                                                   |
| Homologação (fila única, indicações ao SRMC)                 | `docs/25_HOMOLOGACAO.md`                                                 |
| Justiça cívica (ILC, SARC, SRR)                              | `docs/24_JUSTICA_CIVICA.md`                                              |
| SNPP (votação popular, voto secreto)                         | `docs/23_SNPP_PARTICIPACAO_POPULAR.md`                                   |
| Carreiras, XP, Academia e promoção                           | `docs/21_CARREIRAS_E_XP.md`                                              |
| Pesquisa e Desenvolvimento (árvore, PP, efeitos)             | `docs/20_PESQUISA.md`                                                    |
| Simulador de economia e relatório dos 30 dias                | `docs/19_SIMULADOR_ECONOMIA.md`                                          |
| **Plano do que falta da Fase 5 e a Fase 6 completa**         | `docs/16_PLANO_FASES_5_E_6.md`                                           |
| Histórico de ações e decisões                                | `docs/09_REGISTRO_DE_ACOES.md`                                           |
| App antigo e keystore (sem segredos)                         | `docs/00_ILC_APP_ANTIGO.md`                                              |
| PDFs de origem                                               | `docs/referencias/` (compilação, reformulação, sistema militar, quizzes) |
| Protótipo de telas (19 telas)                                | `docs/prototipo/`                                                        |
| Bairro que cresce: obras, porto, trem e aeroporto (plano)    | `docs/52_PLANO_BAIRRO_QUE_CRESCE.md`                                     |
| Bairro que cresce: etapas, situação e troca do mapa          | `docs/53_ETAPAS_DO_BAIRRO.md`                                            |
| Manutenção do jogo durante o deploy                          | `docs/51_MANUTENCAO.md`                                                  |

**Precedência das fontes** quando houver conflito: a decisão mais recente do dono vale mais que o registro (`09`), que vale mais que o roadmap (`03`), que vale mais que os PDFs. Veja também a seção 0 do `02`.

## 3. Código

```
apps/api         Fastify 5 + zod 4. Rotas em src/routes (auth, me, wallet, activities+minigames, world, builds+accelerators, companies+market, admin, config, health)
apps/worker      pg-boss: renda diária, expiração de sessões de atividade, conclusão de obras (cnp.complete_builds) e de ciclos das empresas (cne.complete_runs), fechamento diário com ILE (cne.close_days), população (pop.daily), avisos no celular (push.tick), obras do bairro (town.tick), navios e trem (trade.tick), backup
apps/rooms       Serviço de salas do jogo dos espiões (WebSocket, salas na memória, uma réplica; doc 39)
apps/web         React 19 + Vite 8 PWA + Capacitor 8 (Android em apps/web/android)
  src/screens    Telas (Feed, Incidents, Stories, Composer, Moderation, Citizen, Conflict, DailyPanel, Home, Wallet, World, PlotBuild, Company, Minigame, Games, MinigameAdmin, Settings, Profile, Economy, Town, Port, Resources, Login, Onboarding)
  src/world      three.js: models.ts (modelos em código), scene.ts (WorldView), tech-models.ts e techs.ts (peças das pesquisas) plane.ts (avião com faixa), harbor.ts (mar, navios e trem) e mb.ts (cores e montador)
  src/spy        Jogo dos espiões: conexão, ronda 3D na horizontal (Match.tsx, arquivo-scene.ts) e painel de teste; aparência (look3d.ts) (doc 39)
  src/conflict   Mapa de guerra 3D (war-scene.ts), peças (soldier.ts, pieces.ts), desafios (ChallengeGame.tsx) e, em services/, as cenas dos 20 serviços e a ajuda (doc 49)
  src/arcade     Telas dos novos mini jogos: casca (Shell.tsx), peças 3D (kit.ts) e um arquivo por jogo (doc 42)
  src/sound      Som do app inteiro: efeitos, ambiente e toques feitos na hora, e o hino em audio/ (docs 44 e 54)
  src/ui         Componentes base (Sheet, Tabs, Field, toast…)
packages/core    Domínio: ledger, cidadania, PRBC, carteira, recompensas, atividades, mundo, mini jogos, aceleradores, obras, empresas e Mercado Nacional
packages/db      Drizzle (schema.ts) + migrations SQL numeradas (0000…)
scripts/modelos  Gera as miniaturas 3D a partir do .blend do dono (Python com bpy, doc 30)
scripts/prototipos  Cenas, PDFs (doc 41) e vídeos de explicação (doc 59, seção 7) dos planos; fora do aplicativo
scripts/dev      Verificações juntas e ambiente local para olhar as telas (doc 48, seção 7)
scripts/sim      Simulador de economia offline (`pnpm sim`, doc 19)
packages/shared  Regras puras, dinheiro, env, settings, catálogo e template do mundo, mini jogos e banco inicial
  src/arcade     Regras dos seis novos mini jogos, as mesmas na tela e no servidor (`core/arcade.ts`) (doc 42)
```

### Comandos

```bash
pnpm install && pnpm -r build
pg_ctlcluster 16 main start          # Postgres local (às vezes para sozinho)
TEST_DATABASE_URL=postgres://nd:nd@localhost:5432/nd_test pnpm test
pnpm typecheck && pnpm lint && pnpm exec prettier --check .
pnpm --filter @nd/web build          # confere o bundle (o Mundo é lazy)
pnpm dev                             # api :3000, web :5173, worker
```

**Antes de todo commit:** testes, typecheck, lint e prettier precisam estar limpos. Mudança de tela precisa ser vista no navegador (Playwright headless; para WebGL use `--use-gl=angle --use-angle=swiftshader`).

## 4. Regras que o código nunca pode quebrar

1. **O ledger é de partidas dobradas e append-only.**
   - `transfer()` é idempotente por chave.
   - Nunca existe saldo negativo.
   - Nenhum Đ nasce fora do BCD.
   - `ledger_entries`, `audit_log` e `reward_grants` são protegidos por trigger contra update e delete.
2. **O servidor manda.**
   - O cliente nunca envia valor de recompensa.
   - As atividades usam sessão com seed e estado secreto no servidor, tempo mínimo e prazo, e são finalizadas uma vez só (`FOR UPDATE`).
3. **Os parâmetros econômicos ficam em `settings`**, cada um com o status `aprovado`, `ilustrativo` ou `pendente`. Nunca deixe número de economia fixo no código. Trocar a tabela de preços com o jogo em uso pede também `market.prices_since` e o cancelamento das ordens fora da faixa, como em `applyPricePlan` (doc 46, seção 7).
4. **Teto diário de recompensas** é garantido com advisory lock por usuário.
5. **Toda edição de admin vai para a auditoria**, com o antes e o depois. Botão de admin que muda parâmetro usa `saveSetting()` (`apps/web/src/admin-settings.ts`), que obriga a dar o motivo.
6. **O Mundo** usa a trava 727002 nas edições e na escolha de lote. Um lote tem no máximo um terreno (índice único). Lote com dono não pode ser removido. Lugar de obra futura fica em `RESERVED_SITES` e não recebe lote (doc 53). Prédio de obra coletiva tem `work: true`: só o job o coloca e ninguém o remove. Travas na ordem mapa, empresa, obra. As regras de posicionamento ficam em `packages/shared/src/world.ts` e são as mesmas no cliente e no servidor.
7. **Erros de domínio** usam `DomainError(code, message, status)`. As mensagens para o usuário são em português.
8. **Cidadania:** idade mínima de 18 anos. O telefone é opcional: com telefone, o OTP vai por WhatsApp (WAHA); sem telefone, vai por e-mail (Resend).
9. **Privacidade:** campos novos nascem privados. Nunca registre OTP nem token em log ou resposta.

## 5. Interface (padrões já aprovados)

- **Menu de baixo:** Início · Mundo · Conflito · Governo · Cidadão · Mais (doc 27). Tela nova entra numa dessas áreas; o que sobra vai para a folha **Mais**, num dos três grupos de `DOORS`. No Mundo, atalho novo entra no menu da cidade (`CityMenu.tsx`), nunca solto por cima do mapa (doc 62). Pendências aparecem como contador (`GET /today`) e em "Para você hoje", que abre pela linha do plano no Início.
- **Ícones que se explicam** (doc 27): prefira ícone com número a texto. Use `Stat` e `Act` de `apps/web/src/ui/Hint.tsx`: toque longo explica; ação com consequência abre a janela de detalhes com confirmação; bloqueada, diz o motivo. Botão largo com confirmação: `ConfirmButton`. Nunca use `confirm()` do navegador.
- **Criar conteúdo no Feed:** botão **+** abre a criação em tela cheia, com câmera ou galeria, textos por cima (`Overlays`) e menções (`MentionField`, `MentionText`). Janela de baixo é sempre `Sheet` (`title`, `tall`). A foto entra inteira (`Framed`) e cortar é opção do editor: posts em 1:1, 4:5, 4:3 ou 16:9; stories em 9:16. Área de edição é sempre `Stage`; prévia e arquivo final usam as contas de `photo-edit.ts`; texto é dado, nunca queimado na imagem (doc 28, seção 9).
- **App (APK):** a janela do Android ignora downloads. Para baixar algo dentro do app, use um plugin nativo (`ApkUpdaterPlugin`), nunca só um link (doc 11, seção 9).
- **Instalar no iPhone** (doc 05, seção 5): todo passo a passo usa `IosSteps`; nunca escreva outra instrução. O ícone tem sessão própria (`nd_icone`), nunca a do Safari.
- **Versão nova com o app aberto** (doc 11, seção 12): `src/fresh.ts` cuida da troca. Arquivo que não baixa recarrega uma vez, e tela nunca fica preta.
- **Layout** (doc 35): dourado só na ação principal e no que é do cidadão; sem caixa dentro de caixa; selecionado é branco; imagens do jogo com `Art`/`Thumb`; textos curtos; botões nunca se encostam (o espaço vem de `gap` ou da regra de `ui.css`).
- **Barra de notificações:** nada tocável ou legível pode ficar embaixo dela. Use `--safe-top` e `--safe-bottom` (e `--safe-left` e `--safe-right` com a tela deitada); só `tokens.css` lê `safe-area-inset`.
- **Botão voltar** (doc 35, seção 4): janela nova por cima da tela usa `Sheet`, `PageShell`, `Popover` ou `useBack(aberta, fechar)`. Nunca use `history` direto.
- **Toque na partida** (doc 39, seção 0.8): botão da partida usa `{...tap(agir)}`, nunca `onClick`; medidas das tarefas em `--p`; altura e largura do jogo em `cqh` e `cqw`. Janela em que se perde trabalho ao fechar usa `Sheet` com `solid`.
- **Foto de pessoa:** sempre por `Round` ou `useAvatarSrc`, nunca com o endereço montado à mão.
- **Avisos no celular** (doc 36): só o worker envia, a partir do que já aconteceu. Nunca leve saldo nem texto de outra pessoa. Assunto novo entra em `PUSH_TOPICS`.
- **Som** (doc 44): botões, abas e avisos já soam sozinhos. Momento importante chama `play()`, acerto e erro de partida chamam `hit()` e `miss()` (seção 8), tela viva usa `useAmbient()`, e jogo novo entra em `GAME_SCENES` e `GAME_VOICES`. Nunca toque áudio fora de `src/sound`. A única gravação é o hino (doc 54). Pergunta nova no Quiz Constitucional precisa estar em `constitution-text.ts`.
- **Microinterações** (doc 45): `Button` e `Spinner` já mostram trabalho e falha sozinhos; falha nunca vira lista vazia. Fim de jogo usa `FinaleView`, `celebrate()` só para conquista de verdade e vibração só por `buzz()`. Jogada com meio-termo de verdade na regra usa `usePraise()` (`arcade/praise.ts`); nunca invente um "quase".
- **Manutenção** (doc 51): rota nova já nasce fechada durante a manutenção. A tela é a de `src/maintenance.ts`; partida ao vivo usa `holdMaintenance()`.
- **Novidades** (doc 51, seção 6): entrega que o jogador percebe ganha um item em `NEWS`, em `apps/web/src/changelog.ts`. O que depende de o admin abrir leva `needs`.
- **Tarefa que conta avisa na hora** (doc 50): gravação nova que cumpra uma área do plano entra em `movesPlan`, em `net.ts`. Atalho para o Mundo leva ao lugar certo: `/mundo#terreno`, `/mundo#produzir`, `/mundo#empresa/<id>/<aba>` ou `/mundo#pesquisa/<id>`.
- **Publicações do governo** (doc 57): obra ou pesquisa nova precisa de ministério em `gov-posts.ts` e de foto em `art/posts`; o texto nunca cita jogador.
- **Tela vazia** diz o que vai aparecer ali e, quando der, tem um botão. Nota interna do catálogo nunca chega ao jogador.
- **Janela alta** (`Sheet` com `tall`): o conteúdo rola; use `.talk` para rolar só a lista e `.sheet-foot` para prender o botão principal acima da barra do celular.
- Tema escuro, usando os tokens de `apps/web/src/tokens.css`. Ícones Lucide. Textos em português do Brasil.
- **Mundo:**
  - mapa em tela cheia, com o header translúcido por cima e o menu de baixo;
  - zoom pelos botões **+/−**, pela pinça e pela roda do mouse;
  - estilo cartoon flat, simples mas bem-acabado;
  - modelos feitos em código (arte original, sem copiar jogos existentes).
- **Padrão de ação: popup → tela completa.**
  - Tocar numa parte do mundo abre um **popup** com as ações básicas, preso ao ponto tocado.
  - As opções do popup abrem uma **tela completa** com abas (Informações, Editar e as futuras).
  - Toda função nova do Mundo segue esse padrão.

## 6. Git, CI e PR

- Branch de trabalho: **`claude/eager-lamport-7gj48x`**. Só faça push nela.
- **Não há PR aberto** (os #3, #4 e #5 já foram encerrados). Não abra PR sem pedido do dono; quando abrir, atualize a descrição a cada entrega.
  - Push na `main` só quando o dono pedir.
  - Nunca aprove nem faça merge.
- Commits em português, descrevendo o que muda para o produto.
- **Nunca faça commit de:**
  - `*.jks`;
  - `keystore.properties`;
  - `.env`;
  - segredos de qualquer tipo, nem mesmo na documentação. Na documentação, cite só o nome da variável.
- **CI:** jobs `check` (testes e imagens Docker) e `apk` (Gradle).
  - O `apk` já falhou com 429 do Maven Central. Agora há cache do Gradle.
  - Uma falha de infraestrutura merece no máximo uma nova execução.
- **Deploy** é manual no Easypanel, sem deploy automático. O domínio novo substitui `ilc.narrowconnect.com.br`. Os serviços são:
  - Postgres;
  - R2 (bucket `ilc`);
  - Resend;
  - WAHA;
  - Google OAuth.

## 7. Como documentar (obrigatório)

Toda ação criada, pensada ou estruturada fica registrada:

1. **`docs/09_REGISTRO_DE_ACOES.md`:** uma entrada datada para cada entrega, decisão do dono, mudança de rumo ou incidente. Diga o que foi feito, por quê, onde e o que ficou pendente.
2. **Doc da área** (`05`–`08` ou um novo `NN_…md`): o detalhe técnico e as capturas em `docs/assets/<área>/`.
3. **Roadmap (`03`):** marque `[x]` no que foi entregue, anote as decisões com data e atualize a tabela de decisões pendentes.
4. **Este arquivo:** atualize quando mudar uma regra de trabalho, um padrão de interface ou a estrutura do código.
5. **README:** atualize a tabela de documentos e a seção Andamento.

## 8. Estado atual e próximos passos

Para o detalhe, veja a última entrada de `docs/09`.

- **Prontos:**
  - Fases 0, 1 e 2 (só o motor);
  - Mundo piloto **aprovado**, com editor, popup e tela completa;
  - terrenos dos cidadãos (CNP) no mapa;
  - mini jogos nos prédios (Quiz Diário e Quiz Constitucional na Escola, Despacho, Memória), com banco inicial + admin; um prédio pode ter vários jogos (`WorldKind.minigames`); tudo que tem formato de quiz ou prova corrige na hora por `instantFeedback`, com `useRounds` e `Verdict` na tela (doc 10);
  - 18 mini jogos em 3D nos prédios (docs 42, 57 e 63), com cinco níveis, que a pessoa escolhe entre os abertos, e o interruptor `arcade.open`; jogo novo entra em `ARCADE_GAMES` e ganha miniatura em `art/mini`, e a tela nunca tem regra própria;
  - Feira Nacional com mapa de 40 fases (doc 55): `ArcadeGame.phases` faz o `level` ser a fase; vencer vale sempre 100 e as estrelas saem dos pontos; ajudas só se ganham jogando, nunca com Đ;
  - Balões da Praça com mapa de 40 fases (doc 56): tocar na fila escolhe o balão, especiais se juntam; jogo novo com fases usa `phases.ts`, `phase-book.tsx`, `phase-ui.tsx` e `PhaseMap.tsx`, nunca cópia;
  - dois jogos por carreira (doc 43), em `CAREER_GAMES`: só para quem está nela, rendem XP e cumprem a missão, nunca pagam Đ por partida;
  - aceleradores proporcionais (inventário append-only) e obras com duração real no terreno;
  - empresas (CNE) da cadeia agrícola num lote comprado do Estado, ciclos de produção e Mercado Nacional da população virtual (doc 14);
  - tributos das empresas: IC na venda e ILE no fechamento diário, com demonstrativo (doc 15);
  - funcionários NPC das empresas, com +60% de produção por 20% do lucro com a equipe completa, níveis por treino e habilidades Automático, Produção e Rapidez (docs 14 e 46);
  - falência e recuperação das empresas, com ordens canceladas, liquidação e lote devolvido (doc 14, seção 6); quem mexe em ordens trava os produtos antes da empresa;
  - painel "Vale a pena?" e metas da empresa (doc 14, seção 13); medida de medalha nunca pode cair;
  - mercado entre jogadores: ordens com preço limite, casamento, IC e faixa regulada (doc 14, seção 7); tela "Negociar com cidadãos" (`Trade.tsx`), com a prévia em `shared/trade.ts` (doc 14, seção 14); anúncio com prazo, encerrado por `expireOrders` (seção 15);
  - oferta do Mercado Nacional que recua conforme os jogadores produzem (doc 14, seção 8);
  - população virtual que cresce por dia e limita os empregos (doc 14, seção 9);
  - 2ª leva de setores: madeireira, serraria, mineradora e siderúrgica (doc 14, seção 10);
  - estabilidade econômica: retrato diário, inflação por cesta, faixas e eventos econômicos (doc 18);
  - orçamento público: ministérios, dotação, despesas e Portal da Transparência na aba Governo (doc 17);
  - IPI mensal sobre imóveis, primeira residência isenta, sem confisco (doc 15, seção 4);
  - obras do terreno que consomem tábua e aço das empresas do dono (doc 14, seção 11);
  - pesquisa (Fase 6, fatia A): árvore, projetos, PP passivo (job `research.tick`), aceleradores e efeitos nas empresas, aba Ciência em Governo (doc 20);
  - carreiras e XP (Fase 4c): 6 carreiras (a militar é a do Conflito; polícia e bombeiros acabaram, em `ENDED_CAREERS`, doc 57), admissão, Quiz Profissional, Biblioteca, missões diárias, exame e promoção, tela `/carreiras`; salário diário por patente em `careers.salaries`, pago pelo job `careers.salaries` (doc 21);
  - Copa de Inteligência (`/copa`, job `copa.tick`), projetos nacionais (`/projetos`) e conteúdo das carreiras (`/admin/carreiras`) (docs 31 e 32);
  - SNPP (Fase 4d): ciclos de votação em duas etapas, voto secreto e fila de pesquisas, aba Votação em Governo; pesquisas vão a voto num passo só pela aba Ciência, e quem mostra votação aberta lê `openVotes` (doc 23, seção 7);
  - justiça cívica (Fase 4b, 1ª fatia): ILC, SARC com três advertências e SRR com recursos e reabilitação, tela `/justica` (doc 24);
  - Homologação (Fase 4a): fila única `/homologacao` (doc 25);
  - SIFT e SRMC (Fase 4b completa): ICF fiscal e PMC por indicação homologada, graus e certificados (doc 26);
  - Feed dos cidadãos (Fase 3, 1ª fatia): posts com imagem, curtidas, comentários, denúncia e moderação em `/moderacao`; stories, posts oficiais, perfil público `/c/<id>` com Seguir, aba Seguindo, avisos e filtro de termos; o Início é o Feed (doc 28);
  - Conflito (Fase 7, 1ª fatia, job `war.tick`): mapa de guerra 3D, combate em ciclos, bots, comando por patente, carreira militar, 20 serviços animados (quatro por patente, doc 49), árvore de habilidades e medalhas; as miniaturas saem do modelo do dono por `scripts/modelos/tropas.py` (doc 30, seção 0) (doc 33).
  - plano do dia (`/plano`), primeiros passos, próximo passo no Início, comemorações e painel de retorno (doc 34);
  - habilidades das carreiras civis, com efeito em empresas, obras, pesquisa e estudo (doc 34, seção 8); efeito novo se lê por `perksOf()`;
  - medalhas (`/medalhas`), publicadas no Feed e no perfil público com permissão (doc 34, seção 9);
  - esquadrões (`/esquadrao`), com meta semanal de dias completos (doc 34, seção 10);
  - Infiltrados (doc 39, completo): salas abertas ou com chave, 8 tarefas sorteadas, sabotagens, dossiê, aparência, moderação e prédio no Mundo (`WorldKind.opens`); o equilíbrio se mede com `pnpm --filter @nd/rooms sim`;
  - bairro vivo (doc 53, etapa 2; job `town.tick`, tela `/bairro`): seis atributos que somam ou tiram produção, votação da próxima obra e nove obras coletivas; nasce desligado (`town.open`); o painel de índices do mapa e o que cada obra soma saem de `townSources` e de `city-parts.tsx`;
  - Chamados da cidade (doc 57, etapas 2 a 4; tela `/ocorrencias`): abertos a todos, pagam como mini jogo dentro das partidas pagas do dia e somam no índice do serviço, e nunca agem sobre outro jogador; serviço novo entra em `CALL_SERVICES`, com veículo em `TEAM_CARS`; perguntas de prova entram por `POST /admin/careers/import`;
  - pesquisas no mapa e aviões (doc 53, etapa 4): pesquisa nova em `SEED_TECHS` precisa de peça em `TECH_PROPS`; a peça é enfeite calculado no aparelho, nunca linha do mapa; o avião leva fatos do jogo e recados do admin, nunca texto de jogador;
  - empresa que cresce (doc 53, etapa 5): até três etapas da mesma cadeia num lote, em `company_stages`; código que pergunta o que a empresa faz lê as etapas, nunca só `companies.activity`;
  - porto e trem (doc 53, etapa 6; job `trade.tick`, tela `/porto`): navios compram das empresas com um caixa próprio e limite por dia, o trem leva a carga e enfeites de fora repõem o caixa; nasce desligado (`trade.open`); quem soma venda para obra, navio ou avião lê `outside_sales`;
  - aeroporto e níveis (doc 53, etapa 7; tela `/aeroporto`): pedidos de avião são linhas de `trade_ships` com `via` `aviao`, do mesmo caixa do porto; nível II ou III troca o `kind` do prédio (`porto_2`), então quem procura um prédio usa `baseKind()`;
  - móveis, máquinas e pão especial (doc 53, etapa 8; tela `/enfeites`): a padaria tem duas receitas e as máquinas encurtam ciclos; código que pergunta o que uma etapa faz usa `madeBy()` e `recipeOf()`, nunca `MAKES` nem `cfg.recipes` direto;
  - recursos do dia (`/recursos`, doc 14, seção 17): cota diária garantida por cidadão no Mercado Nacional (`market.citizen_daily_quota`);
  - Alpha 1.0 (doc 40): valores das etapas 1 a 5 aprovados, com teto de Đ300 por dia; valor das etapas que mudar entra também em `ALPHA_KEYS`; painel `/admin/alpha` com as respostas do questionário, já encerrado. Sem função nova antes do fim da avaliação;
  - pesquisa por aba (doc 60; painel `/admin/pesquisa`): nota de 0 a 10 depois de 10 dias jogados; aba do menu que mudar pede `TAB_SURVEY_ID` novo;
- **Aguardando o dono:**
  - tetos de Đ por dia e por semana do Infiltrados (em zero, o jogo não paga Đ; doc 39, seção 0.3);
  - os 7 dias de teste da Alpha e o checklist, que começa em 0 de 12 (doc 40);
  - as decisões da entrega da Alpha (doc 40, seção 7) e a dificuldade dos exames por patente;
  - aprovar ou ajustar os valores ilustrativos da economia (doc 19, seção 5: demanda e preços do Mercado Nacional, indicador de inflação complementar).
- **Valores ilustrativos** ficam para o admin ajustar em Perfil → Configuração (`/admin/config`). Todo parâmetro novo entra no catálogo `packages/shared/src/settings.ts` com `unit` (quando for Đ, %, bps ou segundos) e, se precisar, uma regra em `setting-rules.ts`.
- **Próximos passos:**
  1. Login nativo com Google no APK: código pronto; falta o dono criar o Client ID Android (SHA-1 da keystore) e gerar o APK 2.1.0 (doc 11, seção 9).
  2. **Fase 4 completa:** 4a (doc 25), 4b (docs 24 e 26), 4c com Copa e projetos nacionais (docs 21, 31 e 32) e 4d (doc 23).
  3. **Fase 5 entregue** (F5-1 a F5-12, exceto o IR, F5-3, que espera renda de cidadão empregado, e os aceleradores de área, F5-13, que dependem da Fase 4). Falta o dono aprovar os valores à luz do relatório do simulador (doc 19). **A Fase 6 completa está em `docs/16_PLANO_FASES_5_E_6.md`.**
  4. **Doc 34:** a etapa 7 (avisos no celular) tem o código pronto e espera as chaves do dono (doc 36, seção 5); falta a etapa 8, temporadas.
  5. **Fase 7:** o que falta no doc 33, seção 8.
