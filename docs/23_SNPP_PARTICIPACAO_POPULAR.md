# 23 — SNPP: Participação Popular (Fase 4d)

Fontes: doc 01 §22 (Constituição, arts. 39–41), doc 02 §5.11 e doc 16 (F6-9). **O cidadão comum muda as prioridades do país sem precisar de carreira.** O voto é secreto, vale um por pessoa e não rende Đ, XP nem PMC.

## 1. Como funciona

1. O admin cria um **ciclo** (rascunho) e adiciona **propostas**. Cada proposta tem título, resumo, categoria, custo estimado e, se for o caso, uma **pesquisa civil** ligada (doc 20).
2. Antes de abrir, cada proposta precisa das análises **técnica, jurídica e orçamentária** (mínimo de 10 caracteres cada). Sem isso o ciclo não abre (`ANALYSIS_MISSING`).
3. **Etapa 1 (aprovar):** cada cidadão marca Sim, Não ou Branco em cada proposta. Aprova quem tem **mais Sim do que Não** (maioria simples dos votos válidos; branco não conta; empate rejeita).
4. **Etapa 2 (priorizar):** só se 2 ou mais forem aprovadas. O cidadão ordena **todas as aprovadas**. A apuração é por **contagem de Borda** (com N aprovadas, 1º lugar vale N pontos, o último vale 1). Desempate: mais Sim na etapa 1, depois o id (estável).
5. Com 0 ou 1 aprovada, o ciclo encerra direto (a única aprovada é a 1ª da fila).
6. O resultado fica público: percentual de Sim, votos por tipo, pontos e fatia de prioridade. **Durante a votação só aparece a participação** (quantas pessoas votaram), para não gerar efeito manada.
7. **Fila de execução:** `executeQueue` inicia, na ordem de prioridade, as pesquisas das propostas aprovadas (`startResearch`, doc 20). Para no primeiro projeto que o orçamento do Ministério de C&T não cobre; o restante fica "aguardando". Propostas sem pesquisa são executadas pelo órgão responsável (fora do sistema).

Os prazos (`snpp.stage1_days` 3 e `snpp.stage2_days` 2, ilustrativos) podem ser mudados por ciclo. O job `snpp.close` (a cada 10 minutos) fecha as etapas vencidas e é idempotente. O admin também pode **encerrar a etapa antes do prazo** (vai para a auditoria).

## 2. Regras que não se quebram

- **Sigilo.** `snpp_participation` guarda **quem** votou e em que etapa, e nunca o sentido. `snpp_ballots` guarda o voto **sem `user_id` e sem horário**, com id aleatório. Com as duas tabelas não dá para ligar pessoa e voto. Ambas são **só inserção** (trigger de bloqueio, inclusive `TRUNCATE`).
- **Um cidadão, um voto por etapa** (índice único; `ALREADY_VOTED`). Sem peso por riqueza ou PMC. Sem penalidade por não votar. Sem recompensa por votar ou pelo sentido do voto.
- **Matérias reservadas ao Alto Comando** não entram (`RESERVED_MATTER`): categorias defesa, estratégia, nomeações e sucessão; e qualquer pesquisa que não seja de regime `civil` (rotina, militar e estratégica).
- Só se vota enquanto a etapa está aberta e dentro do prazo (`VOTE_CLOSED`).
- Toda ação do admin e toda apuração vão para a auditoria (`entity = 'snpp'`).

## 3. Trava opcional na pesquisa

`snpp.require_vote_civil` (0 por padrão, ilustrativo): com **1**, `startResearch` recusa uma pesquisa civil que não tenha sido aprovada no SNPP (`NEEDS_VOTE`). Com 0, o admin segue podendo iniciar pesquisas direto. O dono decide quando ligar.

## 4. Onde está

| O quê | Onde |
| --- | --- |
| Tabelas `snpp_cycles`, `snpp_proposals`, `snpp_participation`, `snpp_ballots` | `packages/db/src/schema.ts`, migration `0025_snpp.sql` |
| Categorias e matérias reservadas | `packages/shared/src/snpp.ts` |
| Domínio | `packages/core/src/snpp.ts` (testes em `snpp.integration.test.ts`) |
| Rotas do cidadão | `apps/api/src/routes/snpp.ts`: `GET /snpp`, `POST /snpp/cycles/:id/vote1`, `.../vote2` |
| Rotas do admin | `apps/api/src/routes/admin.ts`: `/admin/snpp/...` (ciclos, propostas, análise, abrir, encerrar etapa, cancelar, executar fila) |
| Job | `snpp.close` em `apps/worker/src/main.ts` |
| Tela | Governo → aba **Votação** (`apps/web/src/screens/Participation.tsx`) |

Capturas: `docs/assets/snpp/` (votação da etapa 1, voto registrado, resultado e fila).

## 5. Parâmetros (Configuração, todos ilustrativos)

`snpp.stage1_days` 3 · `snpp.stage2_days` 2 · `snpp.max_proposals` 10 · `snpp.require_vote_civil` 0.

## 6. O que ainda falta

- Propostas não ligadas a pesquisa (obras e políticas) só registram a vontade popular; falta o "órgão executor" acompanhar o cronograma (justificativa de mudança de prazo, art. 41).
- Elegibilidade do eleitor: hoje todo cidadão com cadastro completo vota. Falta decidir se exige tempo mínimo de cidadania.
- Tela do admin para editar o texto de uma proposta já criada (hoje só a análise; para mudar o resto, remover e recriar no rascunho).
- Indicação ao SRMC dos maiores contribuintes de uma tecnologia (F6-9, 2ª parte; depende da homologação, 4a).

## 7. Votação que todos veem (27/12/2026)

**Levar pesquisas a voto num passo só.** Na aba Ciência, o admin marca de 2 a 5 pesquisas civis que já podem começar e toca em abrir. `openResearchVote` cria o ciclo, escreve as três análises com dados do jogo (pontos, exigências, custo e saldo do ministério) e abre a etapa 1. Ou abre tudo, ou não muda nada. Só há uma votação de pesquisas por vez (`VOTE_RUNNING`). Rota: `POST /admin/snpp/research-vote`. O caminho antigo, proposta por proposta, continua para outros assuntos.

**Onde a votação aparece** (tudo lê `openVotes`):

| Lugar | O que mostra | Some quando |
| --- | --- | --- |
| Início | cartão com o botão Votar, quantos já votaram e o prazo (`VoteCall`) | a pessoa vota |
| Mundo | botão Votar ao lado do índice da cidade (`VoteChip`) | a pessoa vota |
| Aviões do bairro | "Vote na próxima pesquisa" | a etapa termina |
| Aba Ciência | cartão da votação e a marca "Em votação" nas pesquisas | a votação termina |
| Celular | abertura de cada etapa; último dia, só para quem não votou; resultado | não se aplica |

O cartão do Início e o botão do mapa servem também à votação da próxima obra (doc 53).

**Na cédula:** cada pesquisa diz o que o país ganha e quanto custa. Nada vem marcado, e o botão só abre depois de uma escolha. A barra mostra quantos cidadãos votaram, nunca em quê.

**Depois:** a aba Ciência mostra "Os cidadãos escolheram: …" enquanto a mais votada não começa.

**O que não mudou:** voto secreto, um por pessoa, duas etapas, sem recompensa. Abrir a votação e começar a pesquisa escolhida seguem com o admin; fazer isso sozinho é decisão do dono.
