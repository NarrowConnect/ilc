# 14 — Empresas (CNE), produção e Mercado Nacional

> **Alpha 1.0 (24/12/2026):** a folha sai só do lucro (20% desde 25/12/2026, [doc 46](46_PLANO_FUNCIONARIOS_E_PRECOS.md)), o Mercado Nacional tem fundo e margens próprias, toda categoria tem faixa de preço e o limite é de 10 ordens abertas por jogador. Onde este texto divergir, vale o [doc 40](40_ALPHA_1_0.md).

Segunda frente da Fase 5. O cidadão abre uma empresa num lote do mapa, produz com ciclos de tempo real e vende ao **Mercado Nacional**, que representa a população virtual. Base: doc 01, seção 12 (SNDE), e as decisões do dono de 18/12/2026.

## 1. Decisões do dono (18/12/2026)

| Tema | Decisão |
|---|---|
| Local da empresa | **Lote novo comprado do Estado.** O terreno inicial continua sendo a casa. |
| Setores da 1ª entrega | **Só a cadeia agrícola:** fazenda (trigo) → moinho (farinha) → padaria (pão). Os outros setores seguem o mesmo molde depois. |
| Quem compra no início | **População virtual**, pelo Mercado Nacional, a preço de referência, com demanda diária limitada pelo tamanho da população. Pago pelo Tesouro. |
| Turno ativo | **Ciclo com tempo real:** o dono inicia um ciclo (gasta insumos e leva horas, como a obra). Quem esteve ativo no dia ganha bônus. Aceleradores de produção encurtam o ciclo. Sem mini jogo novo agora. |

Os números são todos **ilustrativos** e ficam em `settings`. O admin ajusta na Configuração.

## 2. Regras

### Abrir

- Escolher um **lote livre** do mapa e uma **atividade** (Fazenda, Moinho ou Padaria).
- O cidadão paga dois valores:
  - o **lote** ao Tesouro (`cne.lot_price`), com motivo `lot_purchase`;
  - o **capital inicial** do nível I (`cne.levels`), da carteira dele para a **conta da empresa** (tipo `business`), com motivo `company_capital`.
- Gera o registro `CNE-000001` e um terreno no CNP com finalidade `empresa`, já posto no lote.
- **Limite:** `cne.max_per_citizen` empresas por cidadão (1 no começo).

### Produzir (produção híbrida, Modelo C)

- Cada atividade tem uma **receita** (`cne.activities`): insumo (ou nenhum, no caso da fazenda), produto, quantidade e duração.
- **Iniciar ciclo:** gasta o insumo do estoque da empresa e termina em `finish_at`. É um ciclo aberto por etapa da empresa (seção 18).
- **Quantidade produzida** = receita × multiplicador do nível × (1 + bônus de atividade). O bônus (`cne.active_bonus_pct`) vale se o dono concluiu alguma atividade no dia.
- **Aceleradores** `producao` ou `universal`: a mesma regra das obras (1/15 por parcela, no máximo 5).
- **Concluir:** o job `cne.complete_runs` do worker, a cada minuto, põe o produto no estoque. A tela da empresa também conclui ao abrir.
- **Subir de nível:** o custo sai da conta da empresa para o Tesouro, com motivo `company_upgrade`, e aumenta o multiplicador.

### Estoque

- Inventário **append-only** (`stock_entries`), como os aceleradores: entrada positiva ou negativa, por produto, com chave idempotente.
- O saldo é a soma das entradas e nunca fica negativo (advisory lock por empresa).

### Mercado Nacional (população virtual)

- **Vender ao Mercado:**
  - o estoque sai e o Tesouro paga quantidade × preço de referência à conta da empresa, com motivo `market_sale`;
  - há uma demanda diária nacional por produto, igual a população × consumo por mil habitantes (`market.npc_demand_per_1000`). Acabou a demanda do dia, o Mercado recusa.
- **Comprar do Mercado** (abastecimento NPC, para quem precisa de insumo):
  - a empresa paga referência × (1 + margem) ao Tesouro, com motivo `market_purchase`;
  - há uma oferta diária limitada (`market.npc_supply_per_day`).
- Todas as operações ficam registradas em `npc_market_trades` (append-only).
- A **regra de ouro** do doc 01 se mantém: produto só vira Đ com comprador. Nenhum Đ nasce fora do BCD, porque o Tesouro paga e recebe.

### Dinheiro da empresa

- A conta da empresa é separada da carteira do dono.
- **Aportar:** carteira → empresa (`company_capital`).
- **Retirar:** empresa → carteira (`company_withdrawal`).
- Tributos (IC na venda e ILE no fechamento diário): doc [15](15_TRIBUTOS.md).

## 3. Pendências conhecidas

- Mercado entre jogadores (SMG), com ordens de compra e venda e preço pelas transações.
- Funcionários e Central de Empregos.
- ~~Tributos (ILE, IC) e demonstrativo diário~~: entregue em 18/12/2026 ([doc 15](15_TRIBUTOS.md)). Falta o IR, que chega com os salários.
- Crescimento da população virtual (4 dias reais = 1 ano).
- Redução automática do Mercado Nacional conforme cresce a produção dos jogadores.
- Outros setores.
- Falência e recuperação.

## 4. Implementação (entrega de 18/12/2026)

### Parâmetros (`packages/shared/src/settings.ts`, todos `ilustrativo`)

| Chave | Valor inicial | O que é |
|---|---|---|
| `cne.lot_price` | Đ100 | Preço do lote, pago ao Tesouro |
| `cne.max_per_citizen` | 1 | Empresas por cidadão |
| `cne.levels` | Micro Đ500 ×1 · Pequena Đ2.500 ×2 · Média Đ10.000 ×4 · Grande Đ50.000 ×8 · Corporação Đ200.000 ×16 | Custo e multiplicador de cada nível (o nível I é o capital inicial) |
| `cne.activities` | Fazenda: 100 kg de trigo / 8 h · Moinho: 100 kg de trigo → 80 kg de farinha / 6 h · Padaria: 40 kg de farinha → 100 pães / 4 h | Receitas |
| `cne.active_bonus_pct` | 20 | Bônus do ciclo para quem esteve ativo no dia |
| `pop.size` | 100.000 | População virtual |
| `market.reference_prices` | trigo Đ0,60 · farinha Đ1,70 · pão Đ1,30 · madeira Đ0,50 · tábua Đ1,70 · minério Đ0,60 · aço Đ2,20 | Preço inicial de referência; o Mercado compra abaixo e vende acima |
| `market.prices_since` | hora da última troca de tabela | Negociações, referências e cestas anteriores não contam |
| `market.npc_demand_per_1000` | 60 · 40 · 80 · 40 · 30 · 40 · 25 (mesma ordem) | Consumo diário por mil habitantes |
| `market.npc_supply_per_day` | trigo 6.000 · farinha 3.000 · madeira 4.000 · minério 4.000 | Oferta diária de insumo |
| `market.supply_margin_bps` | 2.000 (20%) | Margem do Mercado ao vender insumo |

A validação de cada estrutura (níveis em ordem, multiplicador ≥ 1, receita com insumo diferente do produto, etc.) fica em `setting-rules.ts`, igual no cliente e no servidor. As regras puras (`runOutput`, `runInput`, `dailyDemand`, `supplyPrice`) ficam em `packages/shared/src/companies.ts`.

### Banco (migration `0011_empresas_mercado`)

- `companies`: CNE único (sequência `company_no_seq`), dono, nome, atividade, nível, conta (`business`) e terreno (`plots.purpose = 'empresa'`), status.
- `stock_entries` (append-only, trigger): entradas por produto, com chave idempotente.
- `production_runs`: um ciclo aberto por empresa (índice único parcial), insumo gasto, produto, bônus e parcelas de acelerador.
- `npc_market_trades` (append-only, trigger): dia, empresa, produto, lado, quantidade, preço, valor e lançamento do ledger.
- Motivos novos do ledger: `lot_purchase`, `company_capital`, `company_withdrawal`, `company_upgrade`, `market_sale`, `market_purchase`.
- Os terrenos de empresa ficam fora das telas de casa: `mapPlots`, `myBuilds` e `startBuild` só usam `purpose = 'residencial'`.

### Domínio (`packages/core/src/companies.ts`)

- `openCompany`: trava o Mundo (727002), confere idade, limite e lote livre e, numa transação só, cobra o lote, cria a conta e a empresa e transfere o capital.
- `startRun`, `accelerateRun`, `completeDueRuns`, `upgradeCompany`, `tradeWithMarket`, `moveCompanyMoney`: cada um com advisory lock `company:<id>`; o Mercado trava também `npc_market:<produto>:<lado>` para a cota do dia.
- `myCompanies` (visão do dono, conclui ciclos vencidos ao abrir) e `mapCompanies` (visão pública do mapa).
- Auditoria: `company.opened`, `company.upgraded`, `company.deposit`, `company.withdrawal`.

### API (`apps/api/src/routes/companies.ts`)

| Rota | O que faz |
|---|---|
| `GET /companies` | Minhas empresas, Mercado do dia, aceleradores e configuração |
| `POST /companies` | Abrir (`name`, `activity`, `objectId`) |
| `POST /companies/:id/runs` | Iniciar ciclo |
| `POST /runs/:id/accelerate` | Usar parcelas (`kind`, `units`) |
| `POST /companies/:id/upgrade` | Subir de nível |
| `POST /companies/:id/market` | Vender ou comprar (`side`, `product`, `qty`) |
| `POST /companies/:id/money` | Aportar ou retirar (`direction`, `amountCents`) |
| `GET /market` | Mercado do dia |

`GET /world` passou a trazer `companies` para o mapa.

### Worker

- Fila `cne.complete_runs`, a cada minuto: conclui os ciclos vencidos e põe o produto no estoque.

### Telas

- **Mapa** (`apps/web/src/world/models.ts` e `scene.ts`): modelos novos em código, com **fazenda** (plantação, celeiro e silo), **moinho** (torre de pedra, pás e sacos) e **padaria** (loja com toldo e chaminé). O lote de empresa mostra o modelo da atividade e o pino, se for sua.
- **Popup** (`World.tsx`):
  - lote livre → **Abrir empresa** (e **Escolher**, se o cidadão ainda espera o terreno);
  - lote de empresa → nome, atividade, CNE e **Empresa**.
- **Tela completa** (`apps/web/src/screens/Company.tsx`):
  - **Abrir empresa:** atividade, nome e o resumo do que sai da carteira;
  - **Empresa:** cabeçalho com nível e caixa e as abas **Produção** (ciclo, progresso, aceleradores, estoque, nível), **Mercado** (vender, com "Tudo", e comprar insumo) e **Dinheiro** (aportar e retirar);
  - empresa de outro cidadão mostra só as informações públicas.

| Popup do lote livre | Abrir empresa | Produção |
|---|---|---|
| ![](assets/empresas/popup-lote-livre.png) | ![](assets/empresas/abrir-empresa-preenchido.png) | ![](assets/empresas/empresa-produzindo.png) |

| Mercado (depois da venda) | Dinheiro | Fazenda no mapa |
|---|---|---|
| ![](assets/empresas/empresa-mercado-vendido.png) | ![](assets/empresas/empresa-dinheiro.png) | ![](assets/empresas/mapa-fazenda.png) |

### Testes

- `packages/shared/src/companies.test.ts`: os padrões validam, a conta do ciclo e as recusas.
- `packages/core/src/companies.integration.test.ts`: abrir (cobrança, lote, limite), ciclo com bônus e acelerador, cadeia fazenda → moinho → padaria pelo Mercado, cota diária, subir de nível, aportar e retirar.
- `apps/api/src/v1.integration.test.ts`: `/companies` no fluxo da API.
- **Navegador** (Playwright, WebGL): abrir uma fazenda num lote livre, iniciar o ciclo (120 kg com o bônus de 20%), concluir, vender 120 kg por Đ24 e ver a fazenda no mapa.

## 5. Funcionários NPC e folha (F5-1, 19/12/2026)

> **Regra em vigor desde 25/12/2026 ([doc 46](46_PLANO_FUNCIONARIOS_E_PRECOS.md), etapa 1):** a equipe completa rende **+60%** em qualquer nível (`cne.team_bonus_pct`) e recebe **20% do lucro novo do dia** (`payroll.margin_pct`), cada funcionário pela sua parte das vagas. O insumo sobe na mesma medida. O salário vai para o fundo do Mercado Nacional, e dia sem lucro não tem folha. Onde o texto abaixo divergir, vale esta nota.

Primeira fatia dos empregos (doc 16, F5-1), nas respostas recomendadas: só **funcionário NPC** (população virtual) e o salário **vai para o Tesouro** como renda da população (nenhum Đ some nem nasce; o Tesouro devolve consumo pelo Mercado Nacional).

- **Dados:** tabela `company_staff` (migration `0013_funcionarios`): título, salário diário fixo na contratação, `status` (`ativo`, `suspenso`, `dispensado`), `hired_day` e `ended_day`. Um dia conta para o funcionário de `hired_day` até o dia anterior a `ended_day`. `company_statements` ganhou `salaries_cents`.
- **Settings (todos `ilustrativo`):** `cne.max_staff_by_level` (2, 4, 8, 16, 32), `cne.staff_bonus_pct` (5% por funcionário ativo, soma com o bônus do turno ativo) e `jobs.reference_wages` (fazenda Đ45, moinho Đ75, padaria Đ90 por dia).
- **Contratar** (`POST /companies/:id/staff`): precisa de vaga no nível e de caixa livre (saldo − ILE reservado) para a folha de um dia de todos os ativos mais o novo. O salário é o de referência da atividade; para mudar, dispense e contrate de novo. Erros: `STAFF_FULL`, `NO_PAYROLL_CASH`.
- **Efeito:** cada funcionário ativo soma `staff_bonus_pct` ao `bonusPct` do ciclo iniciado.
- **Folha:** paga no `cne.close_days`, antes do ILE. Do caixa para o Tesouro, `reason 'salary'`, chave `payroll:<empresa>:<dia>`. Dias só com folha (sem venda) também fecham. Paga na ordem de contratação enquanto o caixa cobrir; **quem não couber fica `suspenso`** (não é pago no vermelho, não rende bônus). `POST /staff/:id/reactivate` volta a pagar a partir de hoje (exige caixa); `POST /staff/:id/fire` dispensa.
- **Contas:** `resultado = vendas − IC − insumos − salários`; o ILE incide sobre o resultado já líquido. A reserva do ILE usa a folha projetada.
- **Telas:** aba **Equipe** (vagas, folha por dia, bônus, contratar, dispensar, reativar) e linha **Salários** em Contas (capturas em `docs/assets/equipe/`).
- **Mudança de assinatura:** `upgradeCompany` e `moveCompanyMoney` recebem `{ tz, now }`, porque a reserva depende do dia de jogo.
- **Níveis e habilidades (25/12/2026):** a cada 7 dias trabalhados, um treino pago ao Tesouro (motivo `staff_training`) dá uma habilidade: Automático, Produção ou Rapidez. Detalhe no [doc 46](46_PLANO_FUNCIONARIOS_E_PRECOS.md), seção 4.
- **Pendente:** cidadão empregado e IR na fonte (F5-3), Central de Empregos, salário variável, manutenção diária (Q5.6), falência (F5-2).

## 6. Falência e recuperação (F5-2, 19/12/2026)

Critério de saída da Fase 5 (doc 03). **Nada punitivo:** sem advertência, sem perda de PMC, XP ou ILC; o histórico fica preservado.

- **Insolvência:** ao fechar cada dia, a empresa com funcionário `suspenso` (sem caixa para o salário) soma um dia de insolvência; sem suspensos, o contador zera. O fechamento diário também passa pelos dias seguintes à suspensão, para o contador andar sem depender de venda.
- **Recuperação:** com `bankruptcy.grace_days` (7) dias seguidos, a empresa vira `recuperacao` e ganha prazo de `bankruptcy.recovery_days` (14). Nela, produz, vende e aporta, mas **não contrata, não sobe de nível e não retira** (`IN_RECOVERY`). Regularizar a folha (aportar e reativar a equipe, ou dispensar) leva a `recuperada` no próximo fechamento.
- **Encerramento:** vencido o prazo ainda insolvente, o fechamento conclui o ciclo em andamento, dispensa a equipe, vende o estoque ao Tesouro pelo preço de referência menos `bankruptcy.liquidation_discount_pct` (30%, sem IC e sem cota do Mercado), devolve o caixa ao dono e **libera o lote** (`plots.world_object_id` fica nulo e o lote reaparece livre no mapa; o terreno antigo fica só como histórico). Empresa encerrada não conta em `cne.max_per_citizen`.
- **Ordens abertas (27/12/2026):** são canceladas no encerramento, antes da liquidação: o produto reservado volta ao estoque e é vendido junto. O fechamento trava os produtos antes da empresa, na mesma ordem de `placeOrder`. O casamento e o livro ignoram empresa encerrada. Ordens deixadas por encerramentos antigos são acertadas por `settleClosedOrders()` no fechamento diário, com o mesmo deságio, e o valor vai para o dono.
- **Dívida:** não existe; o ledger não permite saldo negativo.
- **Dados:** `companies.status` ganhou `recuperacao`, mais `insolvent_days` e `recovery_until`; tabela `company_events` (só inserção) com `recuperacao`, `recuperada` e `encerrada` (migration `0014_falencia`).
- **Telas:** faixa "Em recuperação" na empresa, aviso de dias de insolvência, histórico em Contas e selo "Em recuperação" no popup do mapa (capturas em `docs/assets/falencia/`).
- **Pendente:** a escolha do dono por **encerrar voluntariamente**; notificação ao dono (feed, Fase 3).

## 7. Mercado entre jogadores (F5-4, 19/12/2026)

- **Ordens** (`market_orders`, migration `0015_mercado_jogadores`): compra ou venda de uma empresa, com produto, quantidade e **preço limite** (centavos por unidade). Máximo `market.max_open_orders` (10) abertas por empresa.
- **Casamento** na própria chamada, sob trava `market:<produto>`: melhor preço, depois a mais antiga; o preço da negociação é o da ordem que já estava no livro. **Nunca casa com o próprio dono** (a ordem fica na fila).
- **Estoque e caixa:** a venda trava o estoque (`stock_entries` com `reason 'reserva'`; cancelar devolve o restante). A compra **compromete o caixa** (`qtd restante × limite`): o valor não pode ser retirado nem usado em nível ou contratação (`committedCents`).
- **IC** retido do vendedor (mesmo `tax.ic_bps`), para o Tesouro. As duas pontas entram no demonstrativo do dia (vendas e IC do vendedor, insumos do comprador) e na reserva do ILE.
- **Categorias** (`market.product_categories`): comum (preço livre), essencial e estratégico (`PRICE_BAND`: só preço dentro de `market.price_band_pct` (30%) da referência). Padrão: trigo comum, farinha e pão essenciais.
- **Preço de referência:** média ponderada das últimas `market.ref_window_trades` (20) negociações; sem negócio, vale a semente `market.reference_prices`. É calculado na leitura (sem job nem tabela de preços): as negociações são só inserção (`market_trades`), então o cálculo é reproduzível. **Desvio do plano:** o doc 16 previa o job `market.price_refs`.
- **API:** `GET /market/book/:produto`, `POST /companies/:id/orders`, `DELETE /orders/:id`; `GET /companies` traz as ordens abertas de cada empresa.
- **Tela:** "Negociar com cidadãos", na aba Mercado (seção 14).
- **Prazo dos anúncios:** seção 15. **Pendente:** histórico de preços por dia (doc 47, seção 4.1).

## 8. Oferta do Mercado Nacional que recua (F5-5, 19/12/2026)

- **Regra:** `oferta de hoje = max(piso, base − produção_jogadores_7d × recuo/1000)`. A **base** é `market.npc_supply_per_day`; o **recuo** é `market.npc_supply_decay_per_1000` (500: cada 1.000 unidades produzidas por jogadores tiram 500 da oferta); o **piso** é `market.npc_supply_floor_pct` (20% da base). Função pura `npcSupply` em `packages/shared/src/companies.ts`.
- **Produção dos jogadores:** soma de `production_runs` concluídos nos 7 dias de jogo **anteriores a hoje** (`playerProduction7d`), por produto. Só conta até ontem, então a oferta fica estável no dia e muda no dia seguinte.
- **O que não muda:** a demanda da população e os preços. Só recua a oferta NPC de insumo (`marketToday` e `tradeWithMarket` usam `npcSupplyToday`). `MarketProductView` ganhou `supplyBase`.
- **Sem tabela nova:** é cálculo sobre `production_runs`.
- **Pendente:** a compra NPC recuar quando houver ordens de jogadores melhores; painel do admin com a oferta base e a efetiva.

## 9. População virtual: crescimento e mão de obra (F5-6, 19/12/2026)

- **Crescimento:** `population_days` (migration `0016_populacao`, só inserção) guarda total, parte ativa e empregados por dia de jogo. O job `pop.daily` (de hora em hora, minuto 10) grava os dias que faltam; é idempotente (chave = dia) e recupera atrasos. O primeiro dia fixa a base (`pop.size`); depois `total = base × (1 + taxa)^(dias / pop.days_per_year)`, calculado desde o dia 0 (sem acumular arredondamento). Função pura `populationAt`.
- **Settings (`ilustrativo`):** `pop.growth_bps_per_year` (200 = 2% ao ano simulado), `pop.days_per_year` (4 dias reais = 1 ano) e `pop.active_share_pct` (60% em idade ativa).
- **Mão de obra:** a parte ativa é o teto de empregos. `hireStaff` recusa com `NO_LABOR` quando os funcionários ativos de todas as empresas já igualam a mão de obra; dispensar libera a vaga.
- **Demanda:** `companyConfig` passa a ler a população do último dia gravado (sem registro, vale `pop.size`), então a demanda do Mercado Nacional cresce na mesma proporção.
- **Painel do admin (Economia):** habitantes, mão de obra, empregados e sem emprego (capturas em `docs/assets/populacao/`).
- **Pendente:** faixas estudante, reserva e inativa; saúde e empregos como fatores do crescimento (Fase 6, Medicina avançada).

## 10. Segunda leva de setores (F5-7, 19/12/2026)

Resposta recomendada da Q5.3: **Extrativista** (madeira e ferro) e **Industrial** (tábua e aço). A tábua e o aço alimentam as melhorias do terreno (F5-8).

| Atividade | Setor | Entra | Sai (por ciclo) | Duração |
|---|---|---|---|---|
| Madeireira | Extrativista | — | 100 kg de madeira | 8 h |
| Serraria | Industrial | 100 kg de madeira | 70 un. de tábua | 6 h |
| Mineradora | Extrativista | — | 100 kg de minério de ferro | 8 h |
| Siderúrgica | Industrial | 100 kg de minério | 60 kg de aço | 6 h |

- **Parâmetros** (todos `ilustrativo`, ajustáveis na Configuração): receitas em `cne.activities`; preços de referência (madeira Đ0,30, tábua Đ0,80, minério Đ0,40, aço Đ1,50); demanda da população por mil habitantes (tábua 10, aço 8; matéria-prima 0); oferta NPC (madeira e minério 1.500/dia); categorias (tábua essencial, aço **estratégico**, demais comuns); salários (Đ50, Đ80, Đ60 e Đ100 por dia).
- **Migration `0017_segunda_leva_setores`:** o seed nunca sobrescreve valor, e os validadores exigem todos os produtos e atividades. Por isso a migration acrescenta as chaves novas às configurações **já gravadas** (`novo || atual`: o que o admin editou vence). Sem ela, um banco em produção daria `BAD_SETTING` em toda empresa.
- **Telas:** quatro modelos 3D novos (madeireira, serraria, mineradora, siderúrgica) e ícones na tela da empresa.
- **Entrou depois (27/12/2026):** a marcenaria (móveis) e a fábrica de máquinas, com a migration `0059` (seção 20 e doc 53, etapa 8). Na época: A cadeia de 3 elos do plano fica para uma próxima leva; hoje há duas cadeias de 2 elos.
- **Como acrescentar outro setor:** receita do doc 16, seção F5-7, mais uma migration que mescle as chaves nas configurações existentes.


---

## 11. Obras que consomem materiais (F5-8, 19/12/2026)

- `cnp.build_levels` ganhou `materials: { produto: qty }` por nível (vazio = só Đ). Padrões `ilustrativo`: nível 1 só Đ (a primeira casa não exige empresa); nível 2 pede 100 un. de tábua; nível 3 pede 200 de tábua e 40 kg de aço. A migration `0018` aplica isso aos bancos que já têm a lista gravada, sem mexer em nível que o admin já editou.
- `startBuild` consome o material **antes** de cobrar o Đ, na mesma transação: sai do estoque das empresas do dono, na ordem de criação (a escolha de empresa só importa quando o limite de empresas subir), com `stock_entries` negativas de motivo `obra` e chave `build:<obra>:<produto>:<empresa>`. Falta de estoque: `MATERIALS_MISSING` (422) e nada é cobrado.
- `GET /builds` devolve `materialsOwned` (estoque somado do dono). `PlotBuild.tsx` mostra cada material com o que o cidadão tem e bloqueia "Começar obra" sem estoque.
- **Estoque da casa (conferido em 29/12/2026):** a casa não tem estoque próprio. Ela soma o de todas as empresas do dono, e o que está anunciado à venda não conta. A tela da obra diz isso.
- Admin: Configuração → Obras tem o campo "Materiais" (`tabua:100, aco:40`) em cada nível.
- Teste: `builds.integration.test.ts` (sem estoque → `MATERIALS_MISSING`; com empresa e estoque → consome 100 de tábua e cobra o Đ).

## 12. A venda explicada (25/12/2026)

A venda ao Mercado Nacional e a venda entre jogadores terminam num **recibo**: quanto entrou, para onde foi o resto e o que fazer agora. Nenhuma regra de preço, imposto ou cota mudou. Lista para validar: [doc 46, seção 9](46_PLANO_FUNCIONARIOS_E_PRECOS.md).

![Lista de vendas](assets/empresas/venda-lista.png)

**Regras**

- **Leitura, sem tabela nova:** `companySales()` (`packages/core/src/sales.ts`), em `GET /companies/:id/sales`, junta `npc_market_trades` e `market_trades` e devolve as últimas 20 vendas. Só o dono da empresa lê.
- **Custo do insumo é estimativa:** média das 10 compras mais recentes da empresa, na proporção da receita. Sem compra registrada, a tela não mostra custo. Se o insumo custou mais que a venda, o recibo avisa.
- **Referência entre cidadãos** só aparece quando ainda é a que valeu naquela venda.
- **Marcos** (`SALE_MILESTONES`, `packages/shared/src/sales.ts`): só enfeite. Não rendem Đ, XP nem vantagem, por isso não estão em Configuração.
- **Confete** só na primeira venda, na maior venda da empresa e nos marcos.

**Tela** (`apps/web/src/screens/Sales.tsx` e `sales-rules.ts`)

- O campo já sugere vender tudo o que a cota do dia permite, e o botão diz o valor líquido. A confirmação continua.
- "Por que recebi esse valor?" vem aberto uma vez por aparelho (`nd.sale.explained`). Depois, abre com um toque.
- Ordem atendida por vários compradores vira um recibo só, com o preço médio.
- Vendas a outros cidadãos com a pessoa fora aparecem em "Suas vendas" (`nd.sale.seen.<empresa>`).
- Se o recibo não carregar, a venda continua feita e um aviso diz quanto entrou.

## 13. "Vale a pena?" e metas (27/12/2026)

Dois atalhos no topo da empresa, acima das abas ([doc 47](47_PLANO_MELHORIAS_EMPRESAS.md), fase 1). Os números das imagens são de exemplo.

![Atalhos e painel Vale a pena](assets/empresas-fase1/vale-a-pena.jpg)
![Metas da empresa](assets/empresas-fase1/metas.jpg)

**"Vale a pena?"**

- **Leitura, sem tabela nova:** `companyWorth()` (`packages/core/src/worth.ts`), em `GET /companies/:id/worth`, só para o dono. As contas puras estão em `packages/shared/src/worth.ts`.
- **Lucro:** até sete dias fechados, sem contar os de antes de a empresa existir. Dia sem movimento vale zero. O imposto sobre o lucro (ILE) é calculado sobre o total do período.
- **Cada unidade:** o que entra sem o IC, menos o insumo pela média das 10 compras mais recentes. Sem compra, vale o preço de hoje do Mercado Nacional, e a tela avisa. A folha não entra: a tela lembra a parte da equipe.
- **Onde vender:** ao Mercado Nacional, até onde ele ainda compra hoje, ou "até" quanto daria pela referência entre cidadãos. Sem estoque, a conta é do próximo ciclo.
- **Próximo nível:** custo ÷ (lucro médio por dia × (fator novo ÷ fator atual − 1)), já sem o ILE. Pede três dias fechados com movimento e lucro. Não conta vagas novas. Avisa se o Mercado comprou toda a demanda em algum dia da semana.

**Metas**

- As medalhas que vêm das empresas (`companyGoals()`), com as quatro mais próximas. As mesmas aparecem em `/medalhas`.
- Medem a pessoa, somando todas as empresas, inclusive as encerradas, e os funcionários dispensados. Assim, nenhuma medalha cai.
- Medalha nova deixa o atalho dourado. A comemoração acontece ao abrir, uma vez por aparelho (`nd.goals.seen.<pessoa>`).

## 14. Negociar com cidadãos (27/12/2026)

O Mercado entre jogadores ganhou outra tela e uma correção no casamento. **Nenhum preço, imposto, faixa ou limite mudou.**

![Comprar de cidadãos](assets/mercado-jogadores/negociar.jpg)

**Correções**

- **Compra sem dinheiro travava a venda dos outros.** Uma ordem de compra podia ficar na fila depois de o caixa ser gasto. Quem tentasse vender para ela recebia "Saldo insuficiente", e a venda inteira falhava. Agora a ordem leva o que ainda consegue pagar e sai da fila, e a venda segue com o próximo comprador (`buyerCash` em `market.ts`).
- **Dinheiro reservado não paga o Mercado Nacional:** `CASH_RESERVED` (409) em `tradeWithMarket`. Era a brecha principal; salário e imposto do dia ainda podem consumir o caixa, e por isso a regra acima existe.
- O casamento lê as ordens em lotes de 20, em vez de travar todas as do produto.

**Tela** (`apps/web/src/screens/Trade.tsx`)

- Tocar numa oferta preenche preço e quantidade, no limite do estoque ou do caixa livre. A quantidade soma as ofertas melhores que a tocada.
- O preço já vem sugerido: a referência ou, se for melhor para a pessoa, a melhor oferta do outro lado (`suggestedPrice`).
- Antes de confirmar, a tela mostra o que negocia na hora e o que fica esperando (`matchPreview`, em `packages/shared/src/trade.ts`). As ofertas da própria pessoa não contam. É uma prévia: quem decide é o servidor, e o preço nunca passa do limite.
- Avisa quando o país paga mais ou vende mais barato que o preço escolhido.
- Nos cartões do Mercado Nacional, um atalho aparece quando um cidadão paga mais ou vende mais barato. É só comparação; nada é negociado sozinho.
- "Seus anúncios" mostra quanto já foi negociado; "Últimas trocas", os três negócios mais recentes. As ofertas se atualizam a cada 20 segundos.

**API:** `GET /market/book/:produto` separa `mine` em cada preço; `GET /companies` traz `offers`; `POST /companies/:id/orders` devolve também `totalCents` e `taxCents`.

**Para o dono decidir**

| Decisão | Recomendação |
| --- | --- |
| Prazo nos anúncios (1, 3 ou 7 dias) e aviso no celular quando vender ou vencer | **Aprovado e feito em 27/12/2026** (seção 15) |
| Ao vender ou comprar do país, usar antes a oferta melhor de um cidadão, sozinho (doc 40, seção 8) | Sim, depois do prazo |
| Limite de 25% da demanda do país por jogador (doc 40, seção 8) | Só enquanto houver outro vendedor no dia |

## 15. Prazo dos anúncios (27/12/2026)

![Escolha do prazo e anúncios que venceram](assets/mercado-jogadores/prazo.jpg)

- **Prazo:** 1, 3 ou 7 dias (`market.order_valid_days`), ou sem prazo. `POST /companies/:id/orders` recebe `validDays`, e o servidor calcula a data (`market_orders.expires_at`, migration `0051`). Prazo fora da lista: `BAD_VALIDITY`.
- **Ao vencer,** `expireOrders()` encerra o anúncio com o estado `expirada`: a venda devolve o que sobrou ao estoque e a compra libera o caixa. Roda a cada minuto na fila `market.expire_orders`. Rodar duas vezes ou junto com um cancelamento não devolve em dobro.
- **Vencido não negocia nem aparece**, mesmo que o worker esteja parado.
- **Tela:** a escolha só aparece quando sobra algo para anunciar. "Seus anúncios" mostra quanto falta, e "Anúncios que venceram" explica por três dias por que o produto ou o dinheiro voltou.
- **Avisos no celular:** assunto novo `mercado`. Avisa o dono do anúncio que esperava, nunca quem acabou de negociar com o app aberto. Venda parcial avisa no máximo uma vez por dia; anúncio atendido por inteiro e prazo terminado, uma vez cada. Sem valores no texto.

**Decisões tomadas na entrega (o dono pode mudar)**

- O prazo já vem marcado em 7 dias.
- Os anúncios abertos antes desta versão continuam sem prazo.

## 16. Bairro e obras coletivas (27/12/2026)

- Com o bairro aberto (`town.open`), os seis atributos somam até 12% ou tiram até 18% da produção de todas as empresas. O valor vale para o ciclo que começa e aparece na tela da empresa.
- Entregar tábua ou aço a uma obra é uma venda ao governo, pelo preço de compra do Mercado Nacional e com IC. Não gasta a cota de demanda do Mercado. Detalhes no [doc 53](53_ETAPAS_DO_BAIRRO.md).

## 17. Recursos do dia (27/12/2026)

![Recursos do dia](assets/bairro-vivo/recursos.jpg)

- **Pedido do dono:** um mercado em que o jogador compre uma pequena quantidade de recursos todo dia, além da venda entre jogadores. Assim uma obra do bairro ou da casa não para por falta de serraria ou siderúrgica.
- **Cota por cidadão** em `market.citizen_daily_quota` (ilustrativo): 50 kg de trigo, madeira e minério, 40 kg de farinha, 20 tábuas e 10 kg de aço. Pão fica em zero. Volta à meia-noite, não acumula e soma todas as empresas da pessoa.
- **A cota é um mínimo garantido:** vale mesmo quando a oferta nacional do dia acabou ou é zero, como na tábua e no aço. Compra de insumo feita na tela da empresa também conta nela.
- **Preço:** o de venda do Mercado Nacional, acima da referência. O outro jogador continua podendo vender mais barato, e revender ao país ou à obra não dá lucro.
- **Onde fica:** sai do caixa e vai para o depósito de uma empresa do cidadão. Quem não tem empresa precisa abrir uma.
- **Telas:** `/recursos` (`Resources.tsx`), aberta pelo Mercado Nacional no Mundo, pela aba Mercado da empresa, pela obra do bairro e pela obra da casa. `/recursos#tabua` abre no produto que falta.
- **Sem** migration nem rota nova: é a mesma compra (`tradeWithMarket`), com a trava por produto.

## 18. Empresa com várias etapas (27/12/2026)

![Mercado da empresa ampliada](assets/bairro-etapa5/mercado.jpg)

- A empresa pode ampliar pela própria cadeia, no mesmo lote: fazenda, moinho e padaria; madeireira e serraria; mineradora e siderúrgica. Regras, valores, rotas e simulação no [doc 53](53_ETAPAS_DO_BAIRRO.md), etapa 5.
- **Atividade principal:** `companies.activity` continua sendo a primeira. Código novo que pergunta "o que esta empresa faz" lê `company_stages`, nunca só `companies.activity`.
- **Guardado:** `company_stages.reserved_qty` é a parte do depósito separada para a etapa seguinte. É só uma sugestão de venda, não prende o estoque.
- **Custo do insumo próprio:** o que a empresa mesma produziu não entra como compra no lucro da venda.

## 19. Porto: vender para outros países (27/12/2026)

- Com o porto pronto e o comércio aberto, navios compram o que as empresas fazem, 25% acima do que o Mercado Nacional paga. O trem leva a carga sozinho nas horas marcadas. A venda paga IC e entra na receita do dia como as outras. Regras e simulação no [doc 53](53_ETAPAS_DO_BAIRRO.md), etapa 6.
- Quem soma vendas fora do Mercado e das ordens lê a visão `outside_sales`, que junta obras do bairro, navios e aviões.
- Com o aeroporto, aviões levam pedidos pequenos e pagam 40% a mais, do mesmo caixa e do mesmo limite (doc 53, etapa 7).

## 20. Móveis, máquinas e pão especial (27/12/2026)

![Receita, estoque e máquinas](assets/bairro-etapa8/empresa.jpg)

- **Terceira etapa** nas outras duas cadeias: marcenaria (tábua vira móvel) e fábrica de máquinas (aço vira máquina). São nove atividades e dez produtos.
- **Duas receitas na padaria:** `company_stages.special` guarda a escolha, e `recipeOf()` devolve a receita em vigor. Código novo nunca lê `cfg.recipes` direto para saber o que uma etapa faz.
- **Máquinas instaladas** encurtam em 10% os ciclos que começam nos 7 dias seguintes (`companies.machines_until`).
- **Móveis** também viram enfeites do terreno em `/enfeites`.
- Valores, regras e simulação no [doc 53](53_ETAPAS_DO_BAIRRO.md), etapa 8.

## 21. Trocar o nome (27/12/2026)

- **Tela:** lápis ao lado do nome, na tela da empresa. Só o dono dela vê.
- **Regra:** de 3 a 40 letras, sem custo e sem limite de trocas. O nome passa pelo mesmo filtro de termos do Feed, também ao abrir a empresa.
- **Técnico:** `PATCH /companies/:id` e `renameCompany`. Muda `companies.name` e o nome da conta, e registra `company.renamed` na auditoria com o antes e o depois. O extrato antigo guarda o nome da época.
