# 20 — Pesquisa e Desenvolvimento (Fase 6, Fatia A)

> **Alpha 1.0 (24/12/2026):** cada vaga produz só para a pesquisa dela, com complexidade de I a V, e a administração pode suspender, retomar e cancelar. Onde este texto divergir, vale o [doc 40](40_ALPHA_1_0.md).

Plano completo: `docs/16_PLANO_FASES_5_E_6.md`. Esta é a fatia A (núcleo + aceleradores + tela). PP ativo (F6-7), mundo 3D das instalações (F6-2), SNPP (F6-9) e conteúdo completo (F6-11) ficam para as próximas fatias.

## 1. Como funciona

- **Árvore** em `technologies` (9 áreas, pré-requisitos e efeitos em `jsonb`; desvio do plano, que previa tabelas separadas). `validateTree` (shared) recusa ciclo, pré-requisito inexistente/próprio e alvo de efeito desconhecido. Semente: 11 tecnologias (`SEED_TECHS`), inseridas sem sobrescrever edição do admin.
- **Instalações** (`research_facilities`, universidade e laboratório): do Estado, criadas pelo admin. Cada ativa soma vagas (`research.facility_slots`) e PP/hora (`research.pp_per_hour`). Prédios 3D: tipos de mundo `universidade` (3×2) e `laboratorio` (2×2), modelos em código (`models.ts`), colocados pelo admin no editor do Mundo (captura `docs/assets/pesquisa/predios-3d.png`). O vínculo prédio↔instalação é opcional (`worldObjectId`).
- **Projetos** (`research_projects`): só o admin inicia. O custo sai de `ministry:ciencia` para o Tesouro (motivo `research_funding`); sem saldo, `RESEARCH_FUNDS` e nada é cobrado. Um projeto aberto por tecnologia. Fila por `fundedAt`; vagas = `research.slots_base` + instalações + efeitos.
- **PP passivo:** job horário `research.tick`. PP proporcional ao tempo decorrido, dividido igualmente entre projetos ativos, em milli-PP, idempotente por `tick:<projeto>:<último tick>`. Recupera atraso sem jogadores conectados. **PP nunca vira Đ.**
- **Desbloqueio:** PP ≥ meta e agora ≥ `finishNotBefore`; grava `unlocked_technologies` (append-only) e auditoria.
- **Cancelar:** só na fila; devolve `research.cancel_refund_pct` (100%).
- **Aceleradores:** tipo `pesquisa` ou `universal`, respeitando teto e divisor de `accelerators.*`. Pesquisa militar e estratégica recusa (`NO_ACCELERATORS`).
- **Efeitos** lidos por `techEffect(db, kind, alvo)` (única porta). Já ligados: `production_multiplier_pct` e `run_time_reduction_pct` em `startRun`; `market_supply_cost_pct` em `companyConfig`; `research_speed_pct`, `research_slots`, `health_index_pts` na própria pesquisa. `unlock_*` reservados.
- **Critério de saída:** Mecanização agrícola (+10% fazenda) aumenta a produção no ciclo seguinte (testado).

## 1b. PP ativo: Análise de Dados (F6-7)

- Atividade `pesquisa.analise` no motor de atividades (sessão com seed e gabarito no servidor, tempo mínimo 8 s, prazo 125 s, finalizada uma vez só): 5 sequências numéricas, escolher o próximo termo.
- O cidadão escolhe um projeto **ativo** e finaliza por `POST /research/sessions/:id/finish` (`submission` + `projectId`); o projeto é validado antes de encerrar a partida. PP = `research.pp_per_activity` × nota, limitado pelo teto diário por cidadão (`research.active_pp_daily_cap`) e pela meta do projeto; evento `research_pp_events` (`source=ativo`, `user_id`, chave `ativo:<sessão>:<dia>:<user>`).
- Đ ao cientista: fonte `research` em `REWARD_SOURCES`, com **teto próprio** `research.reward_cap` (fora do teto global, Q6.3) e valor `research.reward_per_activity` × nota. Partidas além de `limits.research_per_day` são treino: sem PP e sem Đ. PP nunca vira Đ nem vai à carteira.
- XP da carreira fica como gancho para a Fase 4. Tela: card "Contribuir" na aba Ciência (`docs/assets/pesquisa/analise-de-dados.png`).
- Limitação conhecida: a rota genérica `/sessions/:id/finish` ainda encerra essa partida pagando só o Đ (sem PP), dentro dos mesmos limites.

## 1c. Conteúdo da árvore (F6-11)

36 tecnologias nas 9 áreas (3 a 6 por área), tiers 1 a 3 com PP crescente (tier 1 ~450–800, tier 2 ~900–1.800, tier 3 ~2.500–6.000) e prazos de 8 h a 7 dias. Pesquisa de Defesa é sempre abstrata (sem armamento real) e `militar` ou `estrategica`; satélites, lançadores e estação orbital são `estrategica`. Efeitos já com regra: produção por setor, redução de ciclo, margem do Mercado, velocidade e vagas de pesquisa e índice de saúde. Os `unlock_item` ficam reservados para a Fase 7. Teste: a árvore é válida, cobre as 9 áreas e o PP cresce por nível. A calibragem do ritmo está no doc 19, seção 5b.

## 2. API e jobs

- Cidadão: `GET /research`, `POST /research/projects/:id/accelerate`.
- Admin: `POST /admin/research/projects`, `DELETE /admin/research/projects/:id`, `PATCH /admin/research/technologies/:id` (revalida a árvore; não muda efeitos de tecnologia já desbloqueada; audita antes/depois), `GET/POST/PATCH /admin/research/facilities`, `POST /admin/research/tick`.
- Worker: `research.tick` (hora cheia).
- Migration `0022_pesquisa` (gatilhos append-only em `research_pp_events` e `unlocked_technologies`).

## 3. Tela

Governo → aba **Ciência**: índice de saúde, vagas, PP/h, aceleradores, árvore por área com estado, barra de PP e botão Acelerar; admin inicia/cancela pesquisas e gerencia instalações. Captura: `docs/assets/pesquisa/ciencia.png`. Cada pesquisa tem uma peça no Mundo, com o botão **Ver no mapa** (doc 53, etapa 4).

**Refeita em 27/12/2026**, a pedido do dono, que a achou perdida. A lista única passava de 9 mil pixels de altura com 42 pesquisas; agora são perto de 1.600. A ordem é: números do país, votação (doc 23, seção 7), o que está em andamento com a Análise de Dados, e todas as pesquisas em três filtros (Próximas, Bloqueadas, Prontas). Bloqueadas e Prontas abrem por área. Cada linha diz o que muda; tocar abre a janela com o resto e as ações. A lista de vagas foi para a explicação do número "Vagas livres".

## 4. Pendente

- Dono: rodar a distribuição de orçamento (o ministério de C&T precisa de saldo) e aprovar os valores `ilustrativo` de `research.*`.
- F6-7 PP ativo (minigame), F6-9 SNPP (Fase 4), F6-11 conteúdo e simulação.

## 4.1 Pesquisas que abrem obras (27/12/2026)

Aviação civil, Carga aérea, Aeroporto internacional, Terminal de contêineres e Porto automático não mudam números: cada uma libera uma obra do bairro (doc 53, etapa 7), e o cartão diz qual. São 42 pesquisas no total.

## 5. Responsividade (mobile e APK)

Revisão de rolagem horizontal em 320 e 360 px: `.page` com coluna `minmax(0,1fr)`, `grid2/grid3` e `between` com `min-width:0`, `.big` com `clamp`, abas com rolagem própria e `overflow-x: clip` em `html/body`. Conferido em Início, Carteira, Jogos, Governo, Perfil, Economia e Mundo (sem rolagem lateral da página).
