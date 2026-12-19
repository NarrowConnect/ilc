# 16 — Plano: o que falta da Fase 5 e a Fase 6 completa

Guia de passagem de bastão. Qualquer agente (ou pessoa) deve conseguir ler **só este arquivo mais os docs que ele cita** e começar a trabalhar. Ele não decide nada pelo dono do produto: onde há dúvida, o texto traz uma **pergunta objetiva com opção recomendada**, como manda o `CLAUDE.md`.

Escrito em 18/12/2026, depois da entrega dos tributos das empresas (doc 15). Se o estado do código mudou, confira a última entrada do `docs/09_REGISTRO_DE_ACOES.md` antes de seguir.

## Sumário

0. [Como usar este documento](#0-como-usar-este-documento)
1. [Estado atual (o que já existe)](#1-estado-atual-o-que-já-existe)
2. [Receitas do repositório (como se faz cada coisa aqui)](#2-receitas-do-repositório)
3. [Fase 5 — o que falta](#3-fase-5--o-que-falta)
4. [Fase 6 — Pesquisa e Desenvolvimento (completa)](#4-fase-6--pesquisa-e-desenvolvimento-completa)
5. [Ordem recomendada e marcos](#5-ordem-recomendada-e-marcos)
6. [Armadilhas já encontradas](#6-armadilhas-já-encontradas)
7. [Perguntas abertas ao dono](#7-perguntas-abertas-ao-dono)
8. [Checklist de entrega](#8-checklist-de-entrega)

---

## 0. Como usar este documento

**Ordem de leitura para quem chega agora (30 minutos):**

1. `CLAUDE.md` (regras de trabalho e **invariantes que o código nunca pode quebrar**, seção 4).
2. A última entrada do `docs/09_REGISTRO_DE_ACOES.md`.
3. `docs/14_EMPRESAS_E_MERCADO.md` e `docs/15_TRIBUTOS.md` (o que as empresas já fazem).
4. `docs/13_OBRAS_E_ACELERADORES.md` (o molde de "tarefa com duração real e acelerador", que a Fase 6 reutiliza).
5. Este arquivo, seção 2 (receitas) e o pacote que você vai pegar.

**Precedência das fontes** (quando houver conflito): decisão mais recente do dono > registro (`09`) > roadmap (`03`) > PDFs. Detalhe na seção 0 do `docs/02`.

**Regras permanentes do dono (valem para todo pacote):**

- **Pergunte toda dúvida importante antes de seguir**, com opção recomendada. A seção 7 já junta as perguntas previsíveis; faça-as com `AskUserQuestion`.
- **Documente tudo**: o que, como, onde e quando. Cada entrega atualiza `09`, o doc da área, o roadmap `03`, o `CLAUDE.md` (se mudar estrutura ou regra) e o README.
- Valores de economia são **ilustrativos** e ficam em `settings`; o admin ajusta em Perfil → Configuração. Nunca fixe número de economia no código.
- Arte **original**, em código. Nada de recriar jogo existente.
- Commits em português, descrevendo o que muda para o produto, com o rodapé de atribuição pedido na sessão.
- Só push na branch de trabalho; push na `main` e PR **só quando o dono pedir**. Nunca aprove nem faça merge.
- Nunca faça commit de `*.jks`, `keystore.properties`, `.env` ou segredo (nem na documentação: cite só o nome da variável).

**Legenda de estado:** ✅ pronto · 🟡 parcial · ⬜ a fazer · ❓ depende de decisão do dono.

**Forma de cada pacote de trabalho** (seções 3 e 4): *Objetivo → Fonte das regras → Regras → Dados → Domínio e API → Worker → Telas → Settings → Testes → Aceite → Perguntas*. Cada pacote tem um código (`F5-1`, `F6-3`…) para citar em commits e no registro.

---

## 1. Estado atual (o que já existe)

| Área | Estado | Onde |
|---|---|---|
| Ledger de partidas dobradas, append-only, idempotente | ✅ | `packages/core/src/ledger.ts` (`transfer`, `systemAccountId`, `citizenAccountId`, `openAccount`, `balanceOf`, `checkLedger`) |
| Cidadania, Carteira Nacional, PRBC (renda diária) | ✅ | docs 05; `citizenship.ts`, `prbc.ts`, `wallet.ts` |
| Motor de recompensas com teto diário e tetos próprios | ✅ | `rewards.ts`; doc 06 |
| Mundo 3D, editor, popup → tela completa, terrenos (CNP) | ✅ | doc 07; `world.ts`; `apps/web/src/world/*`, `screens/World.tsx` |
| Mini jogos nos prédios (Quiz Diário, Constitucional, Despacho, Memória) | ✅ | doc 10, 12 |
| Aceleradores (inventário append-only; parcela = 1/15 da duração; máx. 5) | ✅ | `accelerators.ts`; `packages/shared/src/accelerators.ts`; doc 13 |
| Obras no terreno com duração real e job que conclui | ✅ | `builds.ts`; job `cnp.complete_builds`; doc 13 |
| Tela de Configuração (admin) com validação e auditoria | ✅ | `apps/web/src/screens/Settings.tsx`; `setting-rules.ts` |
| Empresas (CNE): abrir em lote comprado do Estado, cadeia agrícola, níveis I–V, ciclos de produção, estoque append-only, caixa próprio | ✅ | `companies.ts`; `screens/Company.tsx`; doc 14 |
| Mercado Nacional (população virtual compra e vende insumo) | ✅ | `tradeWithMarket`; tabela `npc_market_trades`; doc 14 |
| Tributos: IC 5% por venda, ILE 10% no fechamento diário, demonstrativo, reserva no caixa | ✅ | `closeCompanyDays`, `taxReserve`; job `cne.close_days`; doc 15 |
| Painel de economia do admin (saídas e entradas do Tesouro) | ✅ | `economyReport` em `activities.ts`; `screens/Economy.tsx` |
| APK 2.0.0 publicado e aviso de instalação/atualização | ✅ | `.github/workflows/android-apk.yml`; `InstallBanner.tsx` |
| **XP, carreiras, Academia, SARC, SIFT, SRR, SRMC, SNPP** | ⬜ (Fase 4) | só documentados (docs 01, 12) |
| **Salários e folha** | ⬜ | `LedgerReason 'salary'` existe, sem uso |
| **Árvore tecnológica e pesquisa** | ⬜ | `AcceleratorKind 'pesquisa'` existe como tipo, mas nada o concede nem o usa ainda |

**Importante para a Fase 6:** **não existe XP nem carreira científica no código**. Há só a decisão de projeto. A seção 4 mostra como entregar a pesquisa em fatias que não dependem da Fase 4 e deixa os ganchos prontos.

**Tabelas atuais** (`packages/db/src/schema.ts`): `settings`, `featureFlags`, `auditLog`, `systemStatus`, `users`, `profiles`, `otpCodes`, `refreshTokens`, `accounts`, `accountBalances`, `ledgerEntries`, `issuanceActs`, `plots`, `announcements`, `activitySessions`, `rewardGrants`, `worldObjects`, `minigameItems`, `acceleratorEntries`, `plotBuilds`, `companies`, `stockEntries`, `productionRuns`, `npcMarketTrades`, `companyStatements`. Migrations: `packages/db/drizzle/0000…0012`.

**Jobs atuais** (`apps/worker/src/main.ts`, objeto `QUEUES`): `system.heartbeat`, `system.backup`, `prbc.daily_income`, `activities.expire_sessions`, `cnp.complete_builds`, `cne.complete_runs`, `cne.close_days`.

---

## 2. Receitas do repositório

Tudo abaixo já foi feito várias vezes. **Copie o molde de um pacote existente** (o mais parecido fica indicado em cada pacote).

### 2.1 Novo parâmetro de economia

1. Acrescente a entrada em `packages/shared/src/settings.ts` (`DEFAULT_SETTINGS`): `key`, `value`, `unit` (`'money' | 'seconds' | 'bps' | 'pct'`, quando couber), `description`, `status` e `ref` (ex.: `'doc 16'`).
2. `status` aceita **`aprovado`, `ilustrativo` ou `pendente`** (tipo `SettingStatus`). Valor novo nasce `ilustrativo`.
3. **Antes de criar a chave, procure se ela já existe** (`grep "key: 'x'" packages/shared/src/settings.ts`). O catálogo já tinha `tax.ic_bps`, `tax.ile_bps`, `tax.ir_brackets` e `tax.ipi_monthly_bps` desde a Fase 1. Existe teste que recusa chave repetida.
4. Estrutura complexa (lista, objeto): crie o schema zod em `packages/shared` e um validador em `STRUCTURED` de `setting-rules.ts`. Mínimos que quebram regra: `MIN` no mesmo arquivo.
5. Leia no domínio com `getSettings(db, [...])` (`packages/core/src/settings.ts`). O seed (`seedDefaults`) insere chaves novas e atualiza descrição e `ref` das existentes, **nunca valor nem status**.

### 2.2 Nova tabela e migration

1. Edite `packages/db/src/schema.ts`.
2. `cd packages/db && pnpm exec drizzle-kit generate --name <nome>` gera `drizzle/00NN_<nome>.sql`.
3. **Tabela só de inserção** (estoque, demonstrativo, eventos): acrescente à mão no `.sql` os triggers `nd_block_mutation()` (`BEFORE UPDATE OR DELETE` por linha e `BEFORE TRUNCATE`). Copie de `0011` e `0012`.
4. Reconstrua (`pnpm -r build`), porque os outros pacotes consomem o `dist`.
5. Motivo novo de lançamento: acrescente em `LEDGER_REASONS` (texto, sem migration).

### 2.3 Regra de domínio

- Arquivo em `packages/core/src/<area>.ts`, exportado por `index.ts`.
- Funções recebem `db`, `userId` e opções (`{ tz, now }`) e fazem tudo numa transação. Dinheiro **só** por `transfer(tx, {...})` com `idempotencyKey` e `reason`.
- Concorrência: advisory lock (`pg_advisory_xact_lock(hashtext('<escopo>:<id>'))`). Já existem `727002` (Mundo), `company:<id>` e `npc_market:<produto>:<lado>`.
- Erros: `new DomainError('CODIGO', 'mensagem em português', status)`.
- Edição administrativa ou ação sensível: linha em `auditLog` com antes e depois.
- Tempo: `gameDate(now, tz)` (`time.ts`) dá o dia de jogo; **toda regra recebe `now` por parâmetro** para ser testável.

### 2.4 Tarefa com duração real e acelerador

Molde: `builds.ts` (obra) e `companies.ts` (ciclo de produção). Padrão: linha com `started_at`, `finish_at`, `base_seconds`, `reduced_seconds`, `parcels_used`; `accelerate*` chama `useAccelerator` (área + 1/15 por parcela, teto `accelerators.max_parcels_per_project`), recalcula `finish_at` e conclui se já venceu; um job do worker conclui as vencidas a cada minuto.

### 2.5 Job do worker

Em `apps/worker/src/main.ts`: acrescente o nome em `QUEUES`, depois `boss.createQueue`, `boss.schedule(nome, cron, null, { tz: env.TZ_GAME })` e `boss.work`. Jobs devem ser **idempotentes e recuperar atrasos sozinhos** (ex.: `cne.close_days` roda de hora em hora e fecha qualquer dia pendente).

### 2.6 Rota da API

`apps/api/src/routes/<area>.ts`, registrada em `app.ts`. Use os perfis `citizen` (logado e cidadão) e `limited` (limite de requisições) já usados em `companies.ts`; admin fica em `admin.ts`. Body validado com zod. Erro de domínio vira resposta com `code` e `message`.

### 2.7 Tela

- Padrão **popup → tela completa** (CLAUDE.md, seção 5): tocar num prédio abre o popup com ações básicas; a ação abre `PageShell` com abas. Veja `screens/World.tsx` (`objectPop`, `PageShell`, tipos de `Page`) e `screens/Company.tsx`.
- Componentes: `apps/web/src/ui` (`Card`, `Button`, `Tabs` com `tabs/value/onChange`, `Field`, `Pill`, `ProgressBar`, `Sheet`, `useToast`). Tokens em `tokens.css`. Ícones Lucide. Texto em português do Brasil.
- Modelos 3D novos em `apps/web/src/world/models.ts` (função por tipo, registrada em `BUILDERS`); tipo de elemento em `WORLD_KINDS` (`packages/shared/src/world.ts`).

### 2.8 Teste

- Regra pura: `packages/shared/src/*.test.ts` (vitest).
- Domínio e banco: `packages/core/src/*.integration.test.ts`, com `prepareTestDatabase`, `seedDefaults`, `bootstrapState`. Rode com `TEST_DATABASE_URL=postgres://nd:nd@localhost:5432/nd_test pnpm test`.
- API: `apps/api/src/v1.integration.test.ts`.
- Toda tabela só de inserção ganha teste de que `update` e `delete` falham, e todo teste de dinheiro termina com `checkLedger(db)` ok.

### 2.9 Verificação no navegador (obrigatória para mudança de tela)

Playwright headless com `--use-gl=angle --use-angle=swiftshader` para o Mundo. Suba API (`DATABASE_URL`, `JWT_SECRET` ≥ 32 caracteres, `CORS_ORIGINS`, `ADMIN_EMAILS`, `NODE_ENV=development`) e Vite. Login de teste: o OTP aparece no log da API em desenvolvimento; a renovação do token exige o cabeçalho `x-nd-client: web`. Capturas vão para `docs/assets/<área>/`.

### 2.10 Antes de todo commit

```bash
pnpm -r build
TEST_DATABASE_URL=postgres://nd:nd@localhost:5432/nd_test pnpm test
pnpm typecheck && pnpm lint && pnpm exec prettier --check .
pnpm --filter @nd/web build
```

Postgres local às vezes para sozinho: `pg_ctlcluster 16 main start`.

---

## 3. Fase 5 — o que falta

**Objetivo da fase:** o tycoon — terra, trabalho, empresas e mercado, com economia estável.
**Critério de saída (doc 03):** (1) simulação de 30 dias com inflação em *estável* ou *atenção*; (2) nenhum caminho cria Đ fora do BCD; (3) falência e recuperação funcionando.

### Mapa de dependências

```
F5-1 Funcionários ─┬─> F5-2 Falência
                   ├─> F5-3 IR na fonte (folha)
                   └─> F5-6 Mão de obra da população
F5-4 Mercado entre jogadores ─> F5-5 NPC recuando
F5-7 Outros setores ─> F5-8 Melhorias do terreno
F5-9 IPI e isenções
F5-10 SNOP ─> F5-11 SNEE ─> F5-12 Simulador (fecha a fase)
F5-13 Aceleradores de área     (Quiz Profissional entregue na Fase 4c, doc 21; missões pendentes)
F5-14 Login Google no APK      (independente)
```

---

### F5-1 — Funcionários e empregos (Central Nacional de Empregos) ✅ (1ª fatia, 19/12/2026)

> **Entregue:** só funcionário NPC (Q5.1 e Q5.2 nas respostas recomendadas). Detalhes e decisões de implementação no doc 14, seção 5. **Fica para depois:** cidadão empregado, Central de Empregos (`GET /jobs`), salário variável (`setWage`) e manutenção (Q5.6).

**Objetivo.** A empresa contrata e paga salário do **próprio caixa**. Sem caixa, a vaga fica suspensa.
**Fonte.** Doc 01 §11 (SNTE), §12.4–12.5; doc 02 §5.9.

**Regras**

- **Quem trabalha:** (a) **população virtual** (mão de obra NPC, contratada em lote) e, depois, (b) **cidadãos** (empregado privado). A 1ª fatia recomendada é só (a): não exige carreira nem tela nova para o trabalhador.
- **Vaga:** pertence a uma empresa, tem título, salário diário e estado (`aberta`, `preenchida`, `suspensa`).
- **Salário:** diário, pago do caixa da empresa ao trabalhador (`reason: 'salary'`) no fechamento do dia. O IR entra aqui (F5-3).
- **Despesa no resultado do dia:** a conta do doc 01 §12.5 é `receita − salários − insumos − manutenção = resultado`; ILE 10% sobre o positivo. Hoje `dayResult` só tem vendas − IC − insumos: acrescente **salários** (e, se o dono aprovar, manutenção) em `DayFigures`.
- **Efeito na produção:** funcionários aumentam a capacidade (doc 01 §12.4: "capacidade automática base + turno ativo + funcionários + máquinas"). Propor: cada nível de empresa tem `maxStaff`, e cada funcionário soma `staffBonusPct` ao multiplicador do ciclo (tabela em `settings`, validada).
- **Sem caixa:** se o caixa não cobre a folha do dia, a vaga fica `suspensa` e nenhum salário é pago "no vermelho" (o ledger já proíbe saldo negativo).
- **Salários de referência** (Central de Empregos, doc 01 §11.3): trabalhador agrícola Đ45, operador industrial Đ75, operador logístico Đ90, gerente comercial Đ120, técnico de tecnologia Đ150. São **ilustrativos**; ficam em `settings`.

**Dados (proposta)**

- `job_openings` (id, `company_id`, título, `daily_wage_cents`, `status`, `filled_by` nulo para NPC, `created_at`).
- `payroll_runs` (empresa, dia, total, quantidade, `ledger_entry_id`), **append-only**, único por (empresa, dia). Pode ser parte de `company_statements` (acrescentar `payroll_cents`) para manter o demonstrativo único; decisão de implementação, registre no doc.
- Reason novo: nenhum (usa `salary`). Para NPC, o salário **sai do caixa e vai para o Tesouro?** Não: dinheiro de salário NPC precisa ir para algum lugar. Ver pergunta Q5.1.

**Domínio e API.** `hireNpc`, `fireNpc`, `setWage`, `closeCompanyDays` passa a somar a folha. Rotas: `GET /companies/:id/staff`, `POST /companies/:id/jobs`, `PATCH /jobs/:id`. Central de Empregos: `GET /jobs` (vagas abertas de todos) quando houver cidadão-empregado.

**Worker.** A folha roda dentro do `cne.close_days` (mesmo fechamento diário), não em job novo: assim o resultado do dia, o ILE e a folha ficam consistentes e idempotentes.

**Telas.** Nova aba **Equipe** na empresa (vagas, salário, custo diário, efeito na produção). Aba **Contas** passa a mostrar a linha "Salários".

**Settings.** `cne.max_staff_by_level`, `cne.staff_bonus_pct`, `jobs.reference_wages`.

**Testes.** Folha com caixa suficiente e insuficiente; vaga suspensa; resultado e ILE com salários; ledger fecha; idempotência do fechamento.

**Aceite.** Uma empresa contrata 2 NPCs, a produção sobe pelo bônus, o dia fecha com salários no demonstrativo e o ILE calculado sobre o resultado já líquido.

**Perguntas.** Q5.1 (destino do salário do NPC), Q5.2 (cidadão empregado já na 1ª fatia?).

---

### F5-2 — Falência e recuperação ✅ (19/12/2026)

> **Entregue** como no doc 14, seção 6. A insolvência é medida por funcionário suspenso (e não por "caixa sem cobrir a folha"). Encerramento voluntário e aviso ao dono ficaram para depois.

**Fonte.** Doc 01 §12.6; doc 02 §5.9: "falência não gera infração cívica", não causa perda de PMC.
**Critério de saída da fase** (obrigatório).

**Regras (proposta)**

- **Insolvência:** empresa com caixa insuficiente para a folha por `bankruptcy.grace_days` dias seguidos (ex.: 7) entra em `recuperacao`.
- **Recuperação:** produção continua, mas **sem contratar** e sem retirar dinheiro; o dono pode aportar para sair. Prazo `bankruptcy.recovery_days`.
- **Encerramento:** vencido o prazo sem recuperar, a empresa vira `encerrada`: vagas fecham, estoque restante é vendido ao Mercado Nacional **pelo preço de referência com deságio** (`bankruptcy.liquidation_discount_pct`) e o caixa vai ao dono; o lote **volta ao Estado** (fica livre no mapa; `companies.status = 'encerrada'` já existe e `plots.purpose = 'empresa'` deve ser liberado).
- **Nada punitivo:** sem advertência, sem perda de PMC/XP/ILC, histórico preservado, dono pode abrir outra empresa respeitando `cne.max_per_citizen` (empresa encerrada não conta).
- **Dívida:** não existe; o ledger não permite saldo negativo.

**Dados.** `companies.status` ganha `recuperacao` (hoje: `ativa`, `encerrada`); tabela `company_events` append-only (`aberta`, `entrou_em_recuperacao`, `recuperada`, `encerrada`) com dia e motivo.

**Worker.** Dentro de `cne.close_days`: contador de dias de insolvência por empresa e transições de estado.

**Telas.** Faixa de aviso na empresa ("Em recuperação: restam N dias"); no mapa, empresa em recuperação com selo; aba Contas mostra o histórico de eventos.

**Settings.** `bankruptcy.grace_days`, `bankruptcy.recovery_days`, `bankruptcy.liquidation_discount_pct`.

**Testes.** Transição completa; liquidação devolve o lote e o caixa; encerrada não conta no limite; nenhuma sanção cívica criada; ledger fecha.

**Aceite.** Empresa sem caixa para a folha chega ao encerramento no prazo, e o lote reaparece livre para outro cidadão.

---

### F5-3 — IR na fonte e folha ⬜

**Fonte.** Doc 01 §14.2–14.3; `packages/shared/src/rules/ir.ts` (`progressiveTax`, faixas em `tax.ir_brackets`).

**Regras**

- **Quem paga:** pessoas, descontado **na fonte** (Modelo C: pessoas automático, empresas simplificado).
- **Base tributável:** rendimento profissional (salário). **Isentos:** capital inicial, renda básica (PRBC), recompensas de jogos, prêmios, primeira residência.
- **Mensal:** o IR é apurado por mês sobre a renda do mês. Duas formas: (a) reter a cada pagamento por projeção, ou (b) fechar no fim do mês sobre o acumulado (`tax.monthly_ir`, doc 02 §7). Recomendado **(b)**, com fechamento mensal e demonstrativo do cidadão na Carteira.
- O imposto vai ao Tesouro (`reason: 'tax'`, `meta.tax = 'IR'`).

**Dados.** `income_ledger` ou consulta direta ao `ledger_entries` filtrando `reason = 'salary'` por usuário e mês; `person_tax_statements` (usuário, mês, base, imposto, pago) append-only.

**Worker.** `tax.monthly_ir`, mensal, idempotente por (usuário, mês).

**Telas.** Carteira: aba ou cartão "Imposto de renda" com base, faixas, imposto e comprovante; Economia (admin) já soma `tax`.

**Settings.** Usa `tax.ir_brackets` (já existe). Acrescente a lista de motivos isentos em `tax.ir_exempt_reasons` se preferir configurável.

**Testes.** Exemplos do doc 01: renda Đ5.000 → imposto Đ300; renda Đ30.000 → Đ3.800 (`progressiveTax` já tem teste). Fechamento mensal único; isenções não entram na base.

**Aceite.** Um empregado com salário no mês vê o IR descontado e o comprovante na Carteira.

**Depende de:** F5-1 e de existir renda tributável de cidadão (salário). Sem cidadão-empregado, o IR não tem base; **adie até F5-1 incluir cidadão ou servidor público**.

---

### F5-4 — Mercado entre jogadores (SMG) ✅ (19/12/2026)

> **Entregue** como no doc 14, seção 7. Diferença: o preço de referência é calculado na leitura, sem o job `market.price_refs`.

**Fonte.** Doc 01 §15 (SMG aprovado, três categorias); doc 02 §5.9 (Mercado).

**Regras**

- **Produto** ganha `category`: `strategic` (preço regulado), `essential` (faixa e referência), `common` (livre). Hoje `PRODUCTS` (trigo, farinha, pão) não tem categoria: acrescente em `packages/shared/src/companies.ts` e em `settings` (`market.product_categories`).
- **Ordem:** compra ou venda, de uma empresa, com produto, quantidade e **preço limite**. Casamento por melhor preço e depois por antiguidade (preço/tempo).
- **Estoque e dinheiro:** venda trava o estoque (movimento `reserva`), compra trava o dinheiro; na execução, estoque e Đ trocam de dono numa transação só (`stock_entries` + `transfer`), com **IC 5% retido do vendedor** (já existe `taxOn`).
- **Preço de referência:** passa a vir das transações (mediana ou média ponderada das últimas N, por produto), em job horário `market.price_refs`. O preço fixo atual (`market.reference_prices`) vira **semente** e piso do Mercado Nacional.
- **Faixas:** `essential` e `strategic` recusam ordem fora da faixa `[ref × (1−x), ref × (1+x)]`.
- **Anti-abuso (doc 01 §15.5):** sem negociar consigo mesmo (mesmo dono), limite de ordens abertas, toda operação registrada.

**Dados.** `market_orders` (empresa, lado, produto, qty, qty_restante, preço limite, status, criada em) e `market_trades` append-only (comprador, vendedor, produto, qty, preço, IC, lançamento). `price_refs` (produto, dia, preço, volume) append-only.

**Domínio e API.** `placeOrder`, `cancelOrder`, `matchOrders` (executado na própria chamada e por job de segurança), `marketBook(product)`. Rotas `GET /market/book/:product`, `POST /companies/:id/orders`, `DELETE /orders/:id`.

**Telas.** Aba **Mercado** da empresa ganha duas seções: Mercado Nacional (existe) e **Livro de ofertas** (melhores ofertas, minhas ordens). Tela 12 do protótipo (`docs/prototipo/`).

**Settings.** `market.product_categories`, `market.price_band_pct`, `market.max_open_orders`, `market.ref_window_trades`.

**Testes.** Casamento parcial e total; IC retido; trava de estoque e de caixa; faixa regulada; auto-negociação recusada; concorrência (duas ordens disputando o mesmo estoque) com lock por produto; ledger fecha.

**Aceite.** Duas empresas de donos diferentes negociam trigo no livro, o IC cai no Tesouro e o preço de referência do produto muda com as transações.

---

### F5-5 — Empresas NPC de abastecimento que recuam ✅ (19/12/2026)

> **Entregue** como no doc 14, seção 8 (só o recuo da oferta de insumo).

**Fonte.** Doc 01 §12.1, §15.2: empresas automatizadas garantem o abastecimento inicial e **recuam conforme as empresas de jogadores crescem**.

**Regras.** O Mercado Nacional atual (oferta e demanda fixas em `settings`) vira função da produção dos jogadores: `oferta_npc = max(piso, base − k × produção_jogadores_7d)`. A demanda da população (`pop.size`) continua; o que recua é a **oferta NPC de insumo** (e, opcionalmente, a compra NPC quando há ordens de jogadores melhores).

**Dados.** Pode ser só cálculo (sem tabela nova) lendo `production_runs` concluídos nos últimos 7 dias por produto. Se precisar de histórico, `npc_supply_snapshots` (dia, produto, oferta) append-only.

**Settings.** `market.npc_supply_floor_pct`, `market.npc_supply_decay_per_1000`.

**Testes.** Oferta cai com produção de jogadores e nunca passa do piso; a demanda não muda.

**Aceite.** Duplicando a produção de trigo dos jogadores, o painel mostra a oferta NPC de trigo menor no dia seguinte.

**Depende de:** F5-4 (preço pelas transações) para fazer sentido completo, mas a parte de recuo pode vir antes.

---

### F5-6 — População virtual: crescimento e mão de obra ✅ (19/12/2026, só `ativa` e `total`)

> **Entregue** como no doc 14, seção 9.

**Fonte.** Doc 03 (Fase 5), doc 01 §23.1; guia militar: reserva militar depende dela (doc 08 §4).

**Regras**

- **Tempo simulado:** 4 dias reais = 1 ano. `pop.size` hoje é fixo (100.000).
- **Crescimento:** taxa anual `pop.growth_bps_per_year` ajustada por fatores (empregos disponíveis, saúde — este último vem da Fase 6, tecnologia "Medicina avançada").
- **Faixas:** dividir a população em **ativa** (trabalha), **estudante**, **reserva**, **inativa**. O mínimo viável: só `ativa` e `total`.
- **Mão de obra:** F5-1 contrata NPC desse contingente; cada contratação reduz a `ativa` livre; demitir devolve. Salário NPC **gira** na economia (ver Q5.1).
- **Demanda do Mercado:** continua `população × consumo por mil`, usando a população do dia.

**Dados.** `population_days` (dia, total, ativa, empregada) append-only, escrito por job diário `pop.daily`.

**Worker.** `pop.daily`: cresce a população e grava o dia. Idempotente por dia.

**Telas.** Painel do admin (Economia): população, empregados, desemprego. Cartão público na tela Mercado ("100.000 habitantes").

**Testes.** Crescimento composto por dia (4 dias = 1 ano); empregados nunca passam da ativa; demanda acompanha a população.

**Aceite.** Após 4 dias simulados, a população cresce pela taxa configurada e a demanda de trigo sobe na proporção.

---

### F5-7 — Outros setores e cadeias produtivas ✅ (19/12/2026, 2 cadeias de 2 elos)

> **Entregue** como no doc 14, seção 10. **Armadilha nova:** ao acrescentar produto ou atividade, é preciso uma migration que mescle as chaves nas configurações já gravadas; o seed não altera valores existentes.

**Fonte.** Doc 01 §12.1–12.2.

**Setores previstos:** Extrativista (madeira, petróleo, ferro, minerais), Industrial (máquinas, bens), Comercial (revenda), Construção civil, Tecnológico (pesquisa, melhorias); futuros: transportes, energia, turismo, serviços financeiros. **Toda empresa precisa ter utilidade real no jogo.**

**Cadeias de exemplo**
- Industrial: mineradora (minério) → siderúrgica (aço) → indústria (máquinas) → fazendas.
- Defesa: o Ministério contrata suprimentos (Fase 7 liga aqui).

**Como acrescentar um setor** (o molde já existe):
1. `PRODUCTS` e `COMPANY_ACTIVITIES` em `packages/shared/src/companies.ts` (id, nome, setor, `model`).
2. Receita em `cne.activities`, preço em `market.reference_prices`, demanda/oferta em `market.npc_demand_per_1000` e `market.npc_supply_per_day`. **Os validadores exigem todos os produtos e atividades**: atualize os defaults e as regras `bySchema`.
3. Modelo 3D em `apps/web/src/world/models.ts` (+ `BUILDERS`) e ícone em `Company.tsx`.
4. Migration só se mudar enum no banco (as colunas `product` e `activity` usam enum Drizzle em texto: confira `PRODUCT_VALUES`/`ACTIVITY_*`).
5. Teste da cadeia no `companies.integration.test.ts`.

**Sugestão de 2ª leva (decidir com o dono, Q5.3):** Madeireira → Serraria (tábua) → Marcenaria (móvel); e Mineradora → Siderúrgica (aço). O **aço e a tábua alimentam as melhorias do terreno** (F5-8) e a construção.

**Aceite.** Uma cadeia nova de 3 elos funciona de ponta a ponta com preço, demanda, modelos 3D e doc atualizado.

---

### F5-8 — Melhorias do terreno que consomem recursos ✅ (19/12/2026)

**Fonte.** Doc 03 ("Melhorias que consomem recursos"); doc 01 §13.2: "as melhorias exigem Đ e recursos produzidos por empresas".

**Regras.** Hoje a obra do terreno (`cnp.build_levels`) cobra **só Đ** (ao Tesouro). Passa a poder exigir também **produtos** (ex.: tábua, aço, tijolo) consumidos do **estoque de uma empresa do dono** (ou comprados no Mercado), com o custo em produto por nível em `cnp.build_levels`. Estoque consumido gera `stock_entries` negativas (`reason: 'obra'`).

**Pontos de atenção.** O consumo sai do estoque de **qual** empresa? Se o cidadão tem várias (limite hoje: 1), escolher; com uma só, é automático. A obra continua com duração, aceleradores e andaime.

**Settings.** Estende `cnp.build_levels` (schema em `packages/shared/src/construction.ts`) com `materials: { produto: qty }`; mantenha retrocompatibilidade (lista vazia = só Đ).

**Telas.** `PlotBuild.tsx` mostra o custo em Đ e em produtos, e se o estoque basta.

**Depende de:** F5-7 (produtos de construção).

---

### F5-9 — IPI e isenções ✅ (19/12/2026)

**Fonte.** Doc 01 §14.1: IPI 0,5% ao mês sobre imóveis não isentos; isenções propostas (capital inicial Đ500, renda básica, recompensas, prêmios, **primeira residência**); PMC e XP não são dinheiro e não são tributados.

**Regras.** Mensal, sobre o **valor de referência** do terreno/imóvel (nível da casa em `cnp.build_levels`, e empresas pelo nível). Primeira residência isenta. O terreno inicial gratuito não paga IPI enquanto residencial.

**Dados.** `property_tax_statements` (usuário, mês, base, imposto, pago) append-only. **Quem não tem caixa:** cobra o que houver, registra pendência (sem confisco: "inatividade não causa perda de imóvel", doc 01 §13.3).

**Worker.** `tax.monthly_ipi`.

**Testes.** Isenção da primeira residência; imposto de uma mansão; sem saldo não confisca nem cria dívida negativa.

**Aceite.** No fechamento do mês, o dono de uma casa de nível III paga 0,5% do valor de referência e vê o comprovante.

---

### F5-10 — Orçamento público (SNOP) ✅ (19/12/2026, sem licitações)

**Fonte.** Doc 01 §16, §14.4; doc 02 §5.9.

**Regras**

- **Conta institucional por ministério** (`accounts.kind = 'institution'` já existe no enum). Receita do Tesouro (impostos, taxas, lucros de estatais) distribuída por **dotação** percentual (exemplo ilustrativo de Đ100.000: Defesa 20%, Renda cidadã 20%, Salários públicos 20%, Infraestrutura 15%, Desenvolvimento econômico 10%, C&T 5%, Esportes e cultura 5%, Reserva 5%; **a versão definitiva precisa incluir saúde e educação**).
- **Despesa ordinária:** o próprio ministro (hoje: admin com papel de ministro).
- **Grande despesa:** exige aprovação superior (**Homologação**, que é da Fase 4a; interim: segundo admin aprova).
- **Vedação:** nenhum recurso público vai para conta pessoal; **sem emissão unilateral** para cobrir déficit; BCD emite apenas por ato autorizado (`issuanceActs` já existe).
- **Portal da Transparência:** arrecadação e despesas agregadas, sem dados pessoais.
- **Licitações simples:** o ministério publica uma demanda (produto, quantidade, preço máximo); empresas propõem; vence por critérios objetivos; entrega paga pelo ministério. Liga a produção civil à Defesa e à Pesquisa (F6).

**Dados.** `budget_periods` (período, dotações por ministério), `budget_accounts` (ministério → `account_id`), `public_expenses` (ministério, valor, categoria, status, aprovador) append-only por mudança de estado, `tenders` e `tender_bids` (licitação).

**API.** `GET /budget` (público agregado), `/admin/budget/...` (dotar, gastar, aprovar). **Tela:** Governo → Orçamento e Portal da Transparência (usar a aba "Governo" do menu).

**Settings.** `budget.allocation_bps` (por ministério), `budget.large_expense_cents`.

**Testes.** Dotação não ultrapassa o saldo do Tesouro; gasto acima do limite exige aprovador diferente do autor; Tesouro e ministérios fecham no ledger; transparência não expõe usuário.

**Aceite.** O admin distribui a arrecadação do mês, o ministério gasta num contrato, e o Portal mostra receita, despesa e saldo por ministério.

---

### F5-11 — Estabilidade econômica (SNEE) e eventos ✅ (19/12/2026, sem medidas pré-autorizadas)

**Fonte.** Doc 01 §17; doc 02 §5.9; `settings econ.inflation_bands_bps` (já existe).

**Regras**

- **Inflação** = variação mensal de uma **cesta de preços transacionados** (não a circulação). Faixas: negativa = deflação; 0–2% estável; 2–5% atenção; 5–10% instabilidade; >10% crise.
- **Cesta:** lista de produtos com peso (`snee.basket`), preço = preço de referência do dia (vem de F5-4; até lá, do Mercado Nacional).
- **Painel do BCD** (admin e depois público): circulação, "PIB virtual" (soma dos valores produzidos/vendidos no mês), inflação, crescimento, empresas ativas, reservas.
- **Alertas** por faixa. **Medidas pré-autorizadas** rodam sozinhas (ex.: ajustar `market.supply_margin_bps`, liberar reserva estratégica, subir oferta NPC). Intervenção maior = decisão institucional (admin/Homologação). **Sem reajuste definitivo automático, sem confisco, sem punição por inatividade** (doc 01 §17.4).
- **Eventos econômicos** (doc 01 §17.3): superprodução agrícola (queda de preço de alimento), crise energética (custo industrial), descoberta de recursos, avanço tecnológico, crise internacional, expansão industrial, escassez de insumos. Cada evento é um **modificador temporário** (`econ_events`: tipo, produto, % de efeito, início, fim) que o Mercado e os ciclos leem.

**Dados.** `econ_snapshots` (dia, circulação, PIB, inflação mensal, empresas, reservas) append-only; `econ_events`; `econ_measures` (medidas pré-autorizadas, ligadas/desligadas, com auditoria).

**Worker.** `econ.snapshot` (diário) e `econ.alerts` (diário).

**Telas.** Painel de estabilidade (admin) com série histórica, faixa atual e botão das medidas; selo "Economia: Estável/Atenção…" para todos.

**Testes.** Inflação calculada da cesta; troca de faixa gera alerta; medida pré-autorizada aplica e audita; evento expira.

**Aceite.** Um evento "Superprodução agrícola" reduz o preço de referência do trigo por N dias e o snapshot registra a variação.

---

### F5-12 — Simulador de economia offline ✅ (19/12/2026; fecha a fase)

**Objetivo.** Script que roda **30 a 90 dias simulados** com bots e mede a inflação, para **balancear e aprovar** os valores ilustrativos. É o critério de saída nº 1.

**Como fazer**

- **Local:** `scripts/sim/` (TypeScript com `tsx`), rodando contra um banco temporário (`prepareTestDatabase`) e chamando as **funções de domínio reais** (`openCompany`, `startRun`, `tradeWithMarket`, `closeCompanyDays`, F5-1…), nunca reimplementando regra.
- **Relógio simulado:** todas as regras já recebem `now`; avance o relógio em passos (ex.: 10 minutos) e rode `completeDueRuns`, `closeCompanyDays` e os jobs diários chamando as funções diretamente.
- **Bots:** N cidadãos que abrem empresa, produzem, vendem ao Mercado, aportam e retiram, jogam quizzes dentro do teto. Perfis (ativo, ocioso, especulador).
- **Saídas:** CSV/JSON por dia com circulação, saldo do Tesouro, emissão, tributos, inflação da cesta, empresas ativas/falidas, desemprego. Verificações automáticas: `checkLedger` ok todo dia; **nenhum Đ nasce fora do BCD**; Tesouro nunca negativo; inflação dentro da faixa alvo.
- **Resultado:** relatório em `docs/assets/simulacao/` e doc com os valores sugeridos. **A aprovação dos valores é do dono** (Q5.5).

**Aceite.** `pnpm sim --days 30 --bots 200` termina sem violar invariantes e escreve o relatório; o doc registra os parâmetros testados e a inflação medida.

---

### F5-13 — Aceleradores de área ⬜

**Fonte.** Doc 03; doc 12 §3; doc 13.

**Regras.** Quiz Profissional e missões profissionais pagam **aceleradores da área** (produção, pesquisa, produção militar) e XP. Hoje o Quiz Constitucional paga `universal`. O inventário e o uso já suportam todos os tipos: falta **pagar** os tipos de área e **usar** `pesquisa` (F6-6) e `producao_militar` (Fase 7). Esse pacote **depende da Fase 4** (carreiras e XP) para os quizzes profissionais; a parte de "usar `pesquisa` na pesquisa" é feita dentro da Fase 6.

---

### F5-14 — Login nativo com Google no APK ✅ no código (19/12/2026)

> **Entregue no código.** A API não mudou: o token sai com a audiência do cliente Web. Falta o dono criar o cliente Android no Google Cloud e gerar o APK (doc 11, seção 9). A premissa do plano de que a API deveria aceitar a audiência Android não se confirmou: o plugin pede o token ao cliente Web.

**Fonte.** Doc 03; `apps/web/capacitor.config.ts`; workflow do APK.

**O que fazer.** Plugin de login Google nativo (Capacitor); hoje o botão fica oculto no APK porque o Google bloqueia login dentro de WebView. Exige criar o **Client ID Android** no Google Cloud com o **SHA-1 da keystore de produção** (o dono fornece; **nunca** commitar keystore nem segredo — citar só nomes de variáveis). A API deve aceitar o ID token do cliente nativo (audiência = Client ID Android) além do web. Teste: login real no aparelho. Documente em `docs/05` e `docs/11`. Depois, publicar nova versão pelo workflow *Android APK* (sobe o `versionCode`; o aviso "Nova versão do app" aparece sozinho).

---

## 4. Fase 6 — Pesquisa e Desenvolvimento (completa)

**Objetivo.** Progresso coletivo que melhora a vida de todos. Uma **árvore nacional única e compartilhada**, coordenada pelo Estado, com participação de ministérios, universidades, empresas e cidadãos.
**Fontes.** Doc 01 §21 (SNPD) e §22 (SNPP); doc 02 §5.10–5.11; doc 08 (defesa usa a árvore); doc 13 (aceleradores).
**Critério de saída (doc 03):** a primeira tecnologia (ex.: Medicina avançada) é desbloqueada e **aplica o efeito**.

### 4.1 Conceitos (decididos; não reabrir)

| Conceito | Regra decidida |
|---|---|
| **Árvore** | Única e nacional, em **9 áreas**: Defesa e Segurança · Indústria e Economia · Infraestrutura e Transportes · Saúde e Medicina · Educação · Agricultura e Meio Ambiente · Energia · Computação e Tecnologia · Ciência e Exploração Espacial. |
| **Pré-requisitos** | Ramos dependem uns dos outros (educação básica → universidades → pesquisa médica; rede elétrica → automação). |
| **Modelo C (aprovado)** | Estado coordena; ministérios, universidades, empresas e cidadãos participam; participação popular nos projetos civis. |
| **O que uma pesquisa pode exigir** | Đ, materiais, tempo, pré-requisitos e **PP**. |
| **Capacidade** | Universidades e laboratórios aumentam o número de **pesquisas simultâneas** (vagas da fila). |
| **PP (Pontos de Pesquisa)** | Progresso científico de uma tecnologia. **Não é** pontuação pessoal, moeda, Đ, PMC nem XP. **Vai para o projeto, nunca para a carteira.** |
| **PP passivo** | Universidades, laboratórios e centros **vinculados a projetos financiados** (job). |
| **PP ativo** | Atividades, missões e minigames de **cientistas**. |
| **Desbloqueio** | Só quando atingir a meta de PP **e** cumprir os demais requisitos (Đ, materiais, pré-requisitos). |
| **Recompensa do cientista** | **Đ** pelo trabalho, **XP** para a carreira e **PMC** só em contribuição extraordinária (indicação ao SRMC, **com homologação humana**). |
| **Persistência** | A pesquisa avança **mesmo sem jogadores conectados**. |
| **Regimes** | Projetos civis elegíveis → participação popular (SNPP). Pesquisas técnicas rotineiras → órgão competente. Pesquisas **militares e estratégicas → autoridade constitucional** (reservadas). |
| **Aceleradores** | Tipo `pesquisa` (e `universal`) encurtam pesquisa; mesma regra das obras (parcela = 1/15, máx. 5). **Não são PP, Đ nem PMC.** |
| **Defesa** | Progride por ramos **sem especificações de armamento real**; tecnologia de defesa libera itens de produção (Fase 7) e modernização de divisões. |

**Exemplo oficial (doc 01 §21.4):** Medicina Avançada, meta 1.000 PP: Universidade Nacional 300 + Laboratórios 200 + Atividades dos cientistas 150 = 650 (65%), restam 350.

### 4.2 Estratégia de entrega em fatias

A Fase 6 depende de coisas que ainda não existem (XP, carreira científica, SNPP, SRMC, Homologação, SNOP). **Não espere por elas.** Entregue em fatias, deixando **ganchos explícitos** (campos e flags) para plugar depois:

| Fatia | Entrega | Pacotes | Depende da Fase 4? |
|---|---|---|---|
| **A — Núcleo** | Catálogo da árvore, instalações, projetos, fila, PP passivo, desbloqueio e **um efeito real** (critério de saída) | F6-1 … F6-5, F6-8 (parte de efeitos), F6-10 | **Não** |
| **B — Participação** | Aceleradores `pesquisa`, PP ativo por minigame aberto a qualquer cidadão (interino), Đ ao participante, telas completas | F6-6, F6-7 | Não (XP fica como gancho) |
| **C — Governança** | Projetos civis votados (SNPP), reserva militar/estratégica, indicação ao SRMC, XP e carreira científica | F6-9 | **Sim** (4b, 4c, 4d) |
| **D — Conteúdo** | Árvore completa das 9 áreas, balanceamento e simulação | F6-11 | Não |

Cada fatia deixa o jogo **funcional e testável**.

### 4.3 Modelo de dados (proposta completa)

Todas as tabelas novas em uma migration `0013_pesquisa` (ou por fatia). IDs `uuid` salvo indicação. Tabelas marcadas **(AO)** são **append-only** (trigger).

```
technologies                         -- catálogo (admin edita, com auditoria)
  id text PK (ex.: 'medicina_avancada')
  area text  (enum das 9 áreas)
  name, description text
  pp_goal int                         -- meta de PP
  cost_cents bigint                   -- Đ exigido
  materials jsonb                     -- { produto: qty } exigidos no início
  base_seconds int                    -- prazo mínimo (duração real)
  tier int                            -- nível na árvore (1..n)
  regime text  ('civil' | 'rotina' | 'militar' | 'estrategica')
  active boolean                      -- pode ser pesquisada agora

technology_prereqs                    -- (technology_id, requires_id) PK composta
technology_effects                    -- efeitos aplicados ao desbloquear
  id, technology_id, kind text, target text, value numeric/ int, meta jsonb

research_facilities                   -- instalações que dão capacidade e PP passivo
  id, world_object_id → world_objects, kind ('universidade'|'laboratorio'|'centro'),
  owner ('estado' | company_id | user_id), level int, active boolean

research_projects
  id, technology_id, status ('fila'|'ativo'|'concluido'|'cancelado'),
  funded_by account/user, pp_progress int, funded_at, started_at,
  finish_not_before timestamptz,      -- prazo mínimo (base_seconds, com aceleradores)
  parcels_used int, reduced_seconds int, completed_at
  unique parcial: um projeto não-encerrado por tecnologia

research_pp_events  (AO)              -- todo PP que entra
  id bigserial, project_id, source ('passivo'|'ativo'|'acelerador_nao'…),
  facility_id nulo, user_id nulo (quem contribuiu, só para crédito), pp int, key idempotente, created_at

research_contributions                -- consolidado por usuário/projeto (para recompensa e indicação)
  project_id, user_id, pp_total int, reward_cents bigint, ...

unlocked_technologies (AO)            -- (technology_id) PK, unlocked_at, project_id

research_nominations                  -- indicação ao SRMC (Fatia C)
  id, project_id, user_id, reason, status ('pendente'|'homologada'|'recusada'), decided_by

civil_project_votes / ballots         -- Fatia C (SNPP), ver doc 02 §5.11
```

**Ledger:** motivo novo `research_funding` (Đ de financiamento), e o pagamento ao cientista usa `reward` (com fonte nova `research` em `REWARD_SOURCES`) ou `salary`, conforme Q6.3. **Nenhum Đ nasce de PP.**

**Aceleradores:** `useAccelerator` já aceita área `pesquisa`; acrescentar `'pesquisa'` ao tipo de áreas usadas por `kindFitsArea` se ainda não estiver (o tipo `AccelerableArea` já é `Exclude<AcceleratorKind,'universal'>`).

### 4.4 Pacotes de trabalho

---

#### F6-1 — Catálogo da árvore e efeitos (dados) ✅

**Objetivo.** Ter a árvore como **dados**, editável pelo admin, com validação de pré-requisitos (sem ciclo).

**Regras**

- A árvore é validada: sem **ciclo**; todo pré-requisito existe; `pp_goal > 0`; `base_seconds ≥ 1`.
- Um seed inicial (`packages/shared/src/technologies.ts`) traz a **primeira leva** (seção 4.5). Seed idempotente: insere tecnologias que faltam, **não sobrescreve** valores alterados pelo admin (igual ao seed de `settings`).
- **Efeitos tipados** (`technology_effects.kind`), uma lista fechada e validada em zod, para o código saber onde aplicar:

| `kind` | `target` | Efeito | Onde é lido |
|---|---|---|---|
| `production_multiplier_pct` | atividade ou setor | +X% na quantidade do ciclo | `runOutput` / `startRun` (`companies.ts`) |
| `run_time_reduction_pct` | atividade | −X% na duração base do ciclo | `startRun` |
| `build_time_reduction_pct` | — | −X% na duração das obras | `startBuild` (`builds.ts`) |
| `build_cost_reduction_pct` | — | −X% no custo de obras | `startBuild` |
| `research_speed_pct` | — | +X% de PP passivo | `research.tick` |
| `research_slots` | — | +N vagas de fila | cálculo de capacidade |
| `market_supply_cost_pct` | produto | −X% na margem do Mercado ao vender insumo | `supplyPrice` |
| `population_growth_bps` | — | +X bps/ano | `pop.daily` (F5-6) |
| `health_index_pts` | — | +N no indicador de saúde | painel (4.6) |
| `unlock_activity` | atividade | libera um tipo de empresa | `openCompany` |
| `unlock_world_kind` | tipo de prédio | libera um prédio no Mundo | catálogo de construção |
| `unlock_item` | item de defesa | libera produção (Fase 7) | Fase 7 |

**API central:** `techEffects(db): Promise<EffectIndex>` com cache curto, e `effectSum(index, kind, target)` usado pelas regras. **Regra de ouro:** nenhuma regra consulta a tabela direto; todas passam por esse módulo (`packages/core/src/research.ts`).

**Admin.** Editor da árvore em Perfil → Configuração (nova seção "Pesquisa") ou tela própria `/admin/pesquisa`, com **auditoria antes/depois** e validação de ciclo no cliente e no servidor.

**Testes.** Ciclo recusado; pré-requisito inexistente; seed não sobrescreve valor do admin; `effectSum` soma corretamente e ignora tecnologias não desbloqueadas.

**Aceite.** A árvore inicial carrega, o admin edita um custo e a auditoria registra.

---

#### F6-2 — Instalações de pesquisa (universidades e laboratórios) ✅

**Objetivo.** Dar **capacidade** (vagas) e **PP passivo**.

**Regras**

- Novos tipos de elemento do Mundo (`WORLD_KINDS`, categoria institucional ou nova `pesquisa`): `universidade`, `laboratorio` (e `centro_pesquisa` depois). Modelos 3D originais em `models.ts` (a escola e a academia são o molde institucional).
- **Quem é dono:** na 1ª fatia, **Estado** (colocados pelo admin pelo editor do Mundo, como os demais prédios). Futuro (Q6.2): empresas do setor **Tecnológico** (doc 01 §12.1: "Pesquisas, tecnologias e melhorias") e universidades privadas.
- **Capacidade (vagas da fila):** `slots = base + Σ por instalação (universidade: +a, laboratório: +b) + efeitos research_slots`. Exemplo do doc 01 §21.3: com 3 vagas, três pesquisas correm ao mesmo tempo; a 4ª vaga abre a próxima.
- **PP passivo por hora** de uma instalação = `pp_per_hour(kind, level) × (1 + research_speed)`, distribuído **só** entre projetos **financiados e ativos** vinculados (regra do doc 01 §21.4: "vinculados a projetos financiados").
- A instalação **inativa** (admin) não produz.

**Dados.** `research_facilities` (ligada a `world_objects` por `world_object_id`, como `plots`).

**Telas.** O popup do prédio mostra **Pesquisa** (primário) e Info; abre a tela cheia (F6-10).

**Settings.** `research.slots_base`, `research.facility_slots` (por tipo), `research.pp_per_hour` (por tipo e nível).

**Testes.** Capacidade soma instalações e efeitos; instalação inativa não conta.

**Aceite.** Colocar uma universidade pelo editor abre +1 vaga e aparece na tela de pesquisa.

---

#### F6-3 — Projetos de pesquisa e fila nacional ✅

**Objetivo.** Iniciar, financiar e acompanhar uma pesquisa numa **fila nacional** com vagas.

**Regras**

- **Elegibilidade para iniciar:** todos os pré-requisitos **desbloqueados**; tecnologia `active`; regime permitido para quem inicia (ver 4.4/F6-9); sem outro projeto não encerrado da mesma tecnologia.
- **Financiamento:** o projeto só entra na fila quando o **custo em Đ e os materiais** estão pagos (`funded_at`). Quem paga: ver Q6.1.
  - **Đ:** `transfer(financiador → Tesouro, reason 'research_funding')` por padrão (como as obras), ou do orçamento do Ministério de C&T quando o SNOP (F5-10) existir.
  - **Materiais:** baixa no estoque de uma empresa do financiador (`stock_entries` negativas) ou entrega do Mercado.
- **Fila:** projetos financiados e sem vaga ficam em `fila` por ordem de `funded_at`; ao liberar uma vaga, o próximo vira `ativo`.
- **Prazo mínimo (duração real):** mesmo com PP completo, a tecnologia só desbloqueia após `finish_not_before = started_at + base_seconds` (reduzido por aceleradores). Mesma mecânica de `builds.ts`.
- **Cancelamento:** só antes de `ativo`; devolve o Đ? (Q6.4). Depois de ativo, não cancela.
- **Concorrência:** lock `research:<technology_id>` ao iniciar; lock global `research:queue` ao promover da fila.

**API (proposta).**

| Rota | O que faz |
|---|---|
| `GET /research` | Árvore (por área), meus projetos, fila, vagas, meus aceleradores |
| `GET /research/:techId` | Detalhe: requisitos, PP por fonte, previsão |
| `POST /research/:techId/projects` | Iniciar e financiar |
| `POST /research/projects/:id/accelerate` | Usar aceleradores `pesquisa`/`universal` |
| `DELETE /research/projects/:id` | Cancelar (se `fila`) |
| `GET /research/queue` | Fila nacional pública |

**Testes.** Não inicia sem pré-requisito; sem saldo recusa e nada é cobrado; fila respeita a ordem; vagas liberam o próximo; mesma tecnologia não duplica; ledger fecha.

**Aceite.** Duas pesquisas com 1 vaga: a 2ª fica na fila e vira ativa quando a 1ª conclui.

---

#### F6-4 — PP passivo e desbloqueio (job `research.tick`) ✅

**Objetivo.** A pesquisa **avança sozinha**, mesmo sem ninguém conectado.

**Regras**

- Job **horário** `research.tick` (doc 02 §7). Para cada projeto `ativo`:
  1. calcula o PP passivo das instalações vinculadas desde o último tick (**proporcional ao tempo decorrido**, para recuperar atrasos);
  2. grava em `research_pp_events` (append-only, `source = 'passivo'`, chave idempotente `tick:<projeto>:<instalação>:<hora>`);
  3. soma em `pp_progress` (ou deriva `pp_progress` da soma dos eventos, **recomendado**, para nunca divergir).
- **Distribuição:** uma instalação vincula-se a **um** projeto ativo por vez (a vinculação é por vaga). Regra simples: cada vaga ativa recebe a produção de `capacidade / nº de vagas ativas`. Detalhe em Q6.5.
- **Desbloqueio:** quando `pp_progress ≥ pp_goal` **e** `now ≥ finish_not_before` **e** requisitos (Đ e materiais já pagos): `status = 'concluido'`, grava `unlocked_technologies` (AO), registra auditoria `research.unlocked`, **promove o próximo da fila**, e dispara notificação (quando existir) e a indicação ao SRMC (F6-9).
- Um tick perdido não perde progresso (cálculo proporcional, idempotente).

**Testes.** Dois ticks na mesma hora não duplicam; atraso de 5 h soma 5 h; ao atingir a meta o projeto conclui uma vez só e a próxima da fila começa; sem `finish_not_before` vencido não desbloqueia.

**Aceite.** Parando o app por 6 horas simuladas, o tick seguinte soma as 6 horas e a tecnologia desbloqueia no prazo.

---

#### F6-5 — Efeitos aplicados à economia (o critério de saída) ✅

**Objetivo.** Provar que uma tecnologia **muda o jogo**.

**Regras**

- Implemente `techEffects`/`effectSum` (F6-1) e **plugue em pelo menos** estes pontos já existentes:
  - **Mecanização agrícola** → `production_multiplier_pct` na atividade `fazenda`: em `startRun`, multiplicador final = nível × (1 + bônus ativo + efeito).
  - **Automação industrial** → `production_multiplier_pct` no moinho (e padaria) e/ou `run_time_reduction_pct`.
  - **Ferrovias modernas / logística** → `market_supply_cost_pct` (insumo mais barato).
  - **Universidades avançadas** → `research_speed_pct` e `research_slots`.
- **Medicina avançada (exemplo do critério de saída):** o efeito é `health_index_pts` (indicador de saúde, doc 01 §21.2 "Hospitais: indicadores municipais de saúde") e, se aprovado, `population_growth_bps`. **O indicador de saúde ainda não existe**: crie um indicador **mínimo** (um número nacional exibido no painel, partindo de `research.health_base`) ou, para o critério de saída, **use primeiro uma tecnologia com gancho real** (Mecanização agrícola) e deixe a Medicina para quando o indicador existir (Q6.6).
- O efeito **só vale depois de desbloqueado** e **retroativamente zero** se a tecnologia for removida pelo admin (sem confisco: o admin não pode "apagar" efeito já concedido sem registrar decisão).
- Mostre o efeito ao jogador: "+10% de produção por Mecanização agrícola" no cartão da empresa e no recibo do ciclo.

**Testes.** Ciclo de fazenda com e sem a tecnologia desbloqueada; efeitos soma-se com o bônus ativo; sem tecnologia nada muda; desbloqueio no meio do ciclo não altera o ciclo já iniciado (o ciclo guarda o multiplicador no início).

**Aceite (= critério de saída da Fase 6).** Desbloquear **Mecanização agrícola** aumenta a produção de trigo da fazenda no ciclo seguinte e o painel mostra o efeito.

---

#### F6-6 — Aceleradores de pesquisa ✅

**Molde:** `accelerateBuild` / `accelerateRun`.

**Regras.** `POST /research/projects/:id/accelerate` com `{ kind: 'pesquisa' | 'universal', units }`: encurta `finish_not_before` (1/15 por parcela, máx. 5 = 1/3), grava em `acceleratorEntries` (já existe a função `useAccelerator` com `area: 'pesquisa'`). **Acelerador encurta o prazo mínimo, não dá PP**: se faltar PP, continua esperando. Aceleradores **não valem em pesquisa militar** se o dono decidir assim (doc 08 §2: "aceleradores continuam sem valer em combate"; pesquisa militar é pergunta Q6.7).

**Telas.** Cartão do projeto ativo com "Usar acelerador (N disponíveis)".

**Testes.** Reduz prazo; teto de parcelas; tipo errado recusado; saldo nunca negativo.

---

#### F6-7 — PP ativo: atividades de cientistas ✅

**Objetivo.** Quem joga também faz a pesquisa avançar.

**Regras**

- **Atividade de pesquisa** = um **mini jogo** do motor de atividades (doc 10, mesmo molde de Despacho/Memória): sessão com seed e estado **secretos no servidor**, tempo mínimo e prazo, finalizada uma só vez. Sugestões de conteúdo: *Laboratório* (combinar elementos/receitas), *Análise de dados* (padrões), *Revisão de artigos* (quiz científico). O **jogador escolhe a qual projeto ativo** contribui.
- **PP concedido:** definido **no servidor** pela pontuação (`research.pp_per_activity` × desempenho), **cliente nunca envia valor**. Vai para `research_pp_events` (`source = 'ativo'`, `user_id` do contribuinte) e **só para o projeto**.
- **Teto diário de PP ativo por cidadão** (`research.active_pp_daily_cap`) para evitar farm e para o PP ativo não dominar o passivo (no exemplo oficial, atividades = 150 de 650).
- **O cientista recebe:**
  - **Đ** pelo trabalho: por `grantReward` com fonte nova `research` (entra no **teto diário** de recompensas ou ganha **teto próprio**, como o Quiz Diário; decisão Q6.3). O Đ vem do Tesouro (nunca de PP).
  - **XP** para a carreira: **gancho** (`research_contributions.xp_pending`) até existir XP (Fase 4c).
  - **PMC** apenas na indicação extraordinária (F6-9), nunca automático.
- **Quem pode:** na Fatia B, **qualquer cidadão** (interino); com a carreira científica (4c), restringir ou dar bônus a quem tem a carreira (`research.require_career` em `settings`, desligado por padrão).

**Dados.** Reutiliza `activitySessions`; nova fonte de recompensa `research`; `research_contributions` consolida.

**Testes.** PP só entra pelo servidor, com teto diário; sessão finalizada uma única vez; Đ respeita teto; PP não vai para carteira; ledger fecha.

**Aceite.** Um cidadão joga a atividade, o PP do projeto sobe (ex.: +150 do exemplo) e ele recebe Đ dentro do teto, sem ganhar PP pessoal.

---

#### F6-8 — Telas da Pesquisa (tela 15) ✅

**Padrão:** popup → tela completa (CLAUDE.md §5).

- **Popup** da universidade/laboratório: título, vagas livres/total, projeto em andamento, ações **Pesquisa** (primário) e **Info**.
- **Tela completa "Pesquisa"** (`apps/web/src/screens/Research.tsx`), abas:
  1. **Árvore:** por área (filtro por 9 áreas); cada tecnologia com estado (🔒 bloqueada, disponível, em fila, em pesquisa N%, ✅ desbloqueada), pré-requisitos e efeito. 1ª versão em **lista/cartões por área**; versão gráfica (nós e arestas, SVG) depois.
  2. **Projetos:** fila nacional e vagas; detalhe do projeto com a decomposição de PP **por fonte** (como o exemplo: Universidade Nacional 300 · Laboratórios 200 · Atividades 150 · Total 650/1000 · Restam 350), barra de progresso, previsão de término, aceleradores.
  3. **Contribuir:** atividades de PP ativo e meus resultados.
  4. **Efeitos:** o que já está desbloqueado e o que cada tecnologia mudou.
- **Admin:** editor da árvore e das instalações (F6-1).
- **Tela pública** "Ciência e Tecnologia" no Governo (Portal): tecnologias desbloqueadas e fila.
- **Capturas** em `docs/assets/pesquisa/`.

**Teste de navegador obrigatório:** iniciar pesquisa, ver PP subir após tick forçado, desbloquear e ver o efeito na fazenda.

---

#### F6-9 — Projetos civis (SNPP), reservas e indicação ao SRMC 🟡 (SNPP e reserva entregues em 19/12/2026, doc 23; a indicação ao SRMC com homologação foi entregue em 19/12/2026, doc 25; falta o SRMC conceder o PMC)

**Regimes (decididos, doc 01 §22):**

| Tipo de projeto | Regime | Como entra no código |
|---|---|---|
| Civil elegível | Participação popular | `technologies.regime = 'civil'` e fluxo SNPP |
| Pesquisa técnica rotineira | Órgão competente | `regime = 'rotina'`: o Ministério de C&T/admin inicia |
| Militar e estratégica | Autoridade constitucional (Alto Comando) | `regime = 'militar' | 'estrategica'`: **só admin com papel de Alto Comando inicia; fora de votação**, invisíveis ou em modo resumido ao público |

**SNPP (doc 01 §22, doc 02 §5.11) aplicado à pesquisa**

- **Elegibilidade:** só projetos civis, com **análise técnica, jurídica e orçamentária** anotadas antes da votação.
- **Etapa 1:** aprovar/rejeitar cada projeto (maioria simples dos votos válidos). **Etapa 2:** priorizar os aprovados; a **ordem da fila de execução segue a prioridade**.
- **Sigilo do voto:** tabela de **participação** (quem votou) separada da de **cédulas** (sem `user_id`). O voto **nunca** gera pontuação ou recompensa.
- **Igualdade:** 1 cidadão = 1 voto, sem peso por riqueza ou PMC, sem penalidade por não votar.
- Resultados publicados. Ciclos de votação de duração configurável.

**Indicação ao SRMC.** Quando uma tecnologia desbloqueia, o sistema **indica automaticamente** os maiores contribuintes ao SRMC para **contribuição extraordinária**, **sempre com homologação humana** (`research_nominations.status = 'pendente'` → Homologação). PMC jamais é concedido automaticamente.

**Interino (se a Fase 4 não existir ainda):** crie `research_nominations` e a tela de admin "indicações pendentes" com ação manual; o admin decide e registra. Assim o gancho já funciona.

**Aceite.** Um projeto civil aprovado em duas votações entra na fila pela ordem de prioridade; uma pesquisa militar nunca aparece na votação.

---

#### F6-10 — Operação, segurança e auditoria ⬜

- **Auditoria** em: criar/editar tecnologia, instalação, financiar, cancelar, desbloquear, indicar/homologar.
- **Invariantes** a cobrir com teste: PP nunca sai do projeto; Đ nunca nasce de PP; tabelas AO imutáveis; `checkLedger` ok; efeito não aplicado antes do desbloqueio.
- **Privacidade:** campos novos nascem privados; contribuições individuais só visíveis ao próprio e a admins; públicos veem agregados.
- **Antifraude:** teto diário de PP ativo, sessão única, mesmo `idempotencyKey`, lock por projeto.
- **Admin:** reabrir/ajustar projeto só com motivo e auditoria.

---

#### F6-11 — Conteúdo completo da árvore e balanceamento ✅ (Fatia D)

**Objetivo.** Preencher as **9 áreas** com 4–8 tecnologias cada, com pré-requisitos coerentes, e balancear PP, custo e prazo com o simulador (F5-12).

**Diretrizes de conteúdo**

- Cada tecnologia: **id**, área, nome, descrição curta em português, `tier`, `pp_goal`, `cost_cents`, `materials`, `base_seconds`, `regime`, prerreqs, **um efeito tipado** (4.4/F6-1).
- **Defesa e Segurança:** sempre abstrata, **sem armamento real** (doc 01 §21.1). Efeitos `unlock_item` para a Fase 7.
- **Educação** é a base de tudo: universidades (capacidade) e formação (`research_speed_pct`).
- **Metas de PP em ordem de grandeza:** tier 1 ~ 300–600 PP; tier 2 ~ 1.000–2.000; tier 3 ~ 3.000–6.000 (valores **ilustrativos**; o doc usa meta 1.000 para Medicina avançada).
- **Prazos reais (doc 08 §1):** pesquisas básicas de horas a 1 dia; avançadas de **2 a 7 dias**.

### 4.5 Primeira leva sugerida (ilustrativa, para o seed da Fatia A)

| Id | Área | Pré-req. | PP | Efeito |
|---|---|---|---|---|
| `educacao_basica` | Educação | — | 300 | `research_speed_pct` +5 |
| `universidades_avancadas` | Educação | educacao_basica | 800 | `research_slots` +1; `research_speed_pct` +10 |
| `mecanizacao_agricola` | Agricultura e Meio Ambiente | educacao_basica | 500 | `production_multiplier_pct` +10 (fazenda) |
| `automacao_industrial` | Indústria e Economia | educacao_basica | 750 | `production_multiplier_pct` +8 (moinho, padaria) |
| `rede_eletrica` | Energia | — | 400 | libera `automacao_industrial`(pré-req.) |
| `ferrovias_modernas` | Infraestrutura e Transportes | rede_eletrica | 900 | `market_supply_cost_pct` −15 |
| `medicina_avancada` | Saúde e Medicina | universidades_avancadas | 1.000 | `health_index_pts` +N; (opc.) `population_growth_bps` |
| `energia_renovavel` | Energia | rede_eletrica | 1.100 | reduz custos industriais (efeito a definir) |
| `computacao_basica` | Computação e Tecnologia | educacao_basica | 600 | libera setor Tecnológico |
| `satelites` | Ciência e Exploração Espacial | computacao_basica, energia_renovavel | 2.500 | informação do mapa (Fase 7) |
| `comunicacoes_seguras` | Defesa e Segurança | computacao_basica | 1.200 | `unlock_item` (reservada, regime militar) |

> O exemplo canônico do doc 01 (Medicina Avançada, 1.000 PP, 65% de progresso) deve existir **com esses números** no seed, para o teste de aceite bater com o texto do planejamento.

### 4.6 Indicador de saúde (mínimo)

Para que "Medicina avançada" **aplique efeito**: `health_index` nacional = `research.health_base + Σ health_index_pts`, exibido no painel do admin e no cartão público "Ciência e Tecnologia". Nada além disso na primeira entrega (hospitais municipais e indicadores por município são pós-Fase 6).

### 4.7 Settings da Fase 6 (todos `ilustrativo`, com `unit`)

`research.slots_base` · `research.facility_slots` · `research.pp_per_hour` · `research.active_pp_daily_cap` · `research.pp_per_activity` · `research.require_career` · `research.health_base` · `research.cancel_refund_pct` · `research.reward_cap` (se teto próprio) · mais as reutilizadas `accelerators.max_parcels_per_project` e `accelerators.parcel_divisor`.

### 4.8 Jobs da Fase 6

| Job | Frequência | Função |
|---|---|---|
| `research.tick` | Horário | PP passivo, desbloqueios, promoção da fila |
| `research.close_votes` (Fatia C) | Diário | Encerra ciclos de votação SNPP |
| `research.nominations` (Fatia C) | Ao desbloquear | Gera indicações ao SRMC |

### 4.9 Testes da Fase 6 (mínimo)

- **shared:** validação da árvore (ciclo, pré-requisito), soma de efeitos, regras de capacidade, catálogo sem chave repetida.
- **core (integração):** financiar/fila/vagas; PP passivo proporcional ao tempo; teto de PP ativo; desbloqueio único; efeito na produção; acelerador encurta prazo; PP nunca vai à carteira; AO imutáveis; ledger fecha.
- **api:** rotas de `/research*` (autorização, validação, erros em português).
- **navegador:** fluxo completo de F6-8.
- **simulação:** inclua a pesquisa no simulador (F5-12) para checar que o Đ de pesquisa não gera inflação.

### 4.10 Critério de saída da Fase 6

1. A **primeira tecnologia** é pesquisada de ponta a ponta (financiamento → fila → PP passivo e ativo → prazo → desbloqueio) e **aplica o efeito** no jogo (Mecanização agrícola; Medicina avançada quando houver o indicador).
2. A pesquisa **avança sem jogadores conectados**.
3. PP **nunca** vira Đ/XP/PMC; indicação ao SRMC sempre com homologação humana.
4. Pesquisa militar/estratégica não aparece na votação popular.
5. Testes, typecheck, lint, prettier e build verdes; docs atualizados (novo `docs/17_PESQUISA.md` com decisões, modelo de dados, rotas, telas e capturas).

---

## 5. Ordem recomendada e marcos

**Marco 1 — Economia com gente (Fase 5, parte 1)**
`F5-1 Funcionários` → `F5-2 Falência` → `F5-6 População (mão de obra)`.
*Entrega:* empresas com equipe, folha no demonstrativo e ciclo de vida completo.

**Marco 2 — Mercado de verdade (Fase 5, parte 2)**
`F5-4 Mercado entre jogadores` → `F5-5 NPC recuando` → `F5-7 Outros setores` → `F5-8 Melhorias do terreno`.

**Marco 3 — Governo na economia (Fase 5, parte 3)**
`F5-3 IR` (assim que houver renda de cidadão) → `F5-9 IPI` → `F5-10 SNOP` → `F5-11 SNEE`.

**Marco 4 — Fechar a Fase 5**
`F5-12 Simulador` → ajustar valores com o dono → marcar valores `aprovado`. `F5-14 Google no APK` pode entrar em qualquer ponto.

**Marco 5 — Fase 6, Fatia A (núcleo)**
`F6-1 → F6-2 → F6-3 → F6-4 → F6-5 → F6-8 (telas)`. **Dá pra começar a Fatia A em paralelo ao Marco 3**, porque não depende de SNOP nem de Fase 4 (use o Tesouro direto como financiador).

**Marco 6 — Fase 6, Fatia B (participação)**
`F6-6 Aceleradores` → `F6-7 PP ativo` (+ telas).

**Marco 7 — Fase 6, Fatia C e D**
`F6-9` (com a Fase 4) e `F6-11` (conteúdo e balanceamento com o simulador).

> **Por onde começar amanhã (recomendação):** `F5-1 Funcionários e empregos`, pela dependência de quase tudo (IR, falência, população). A Fase 6 pode ser aberta em paralelo por um segundo agente a partir do `F6-1`, pois toca arquivos diferentes (`research.ts`, `technologies.ts`, `Research.tsx`).

**Conflitos prováveis entre agentes em paralelo:** `packages/shared/src/settings.ts`, `packages/db/src/schema.ts`, `packages/core/src/index.ts`, `apps/worker/src/main.ts`, `docs/09_REGISTRO_DE_ACOES.md` e a numeração das migrations (`drizzle/00NN`). Combinem **quem gera a próxima migration** e reconstruam (`pnpm -r build`) depois de cada merge.

---

## 6. Armadilhas já encontradas

1. **Chave de `settings` repetida** quebra o teste do seed (`seedDefaults` conta as chaves). Procure antes de criar; há teste novo que impede.
2. **`pnpm -r build` depois de mudar `shared` ou `db`:** os outros pacotes consomem o `dist`; sem reconstruir, o teste vê código velho.
3. **Postgres local para sozinho** (`ECONNREFUSED`): `pg_ctlcluster 16 main start`.
4. **Vocabulário de status de `settings`:** o tipo `SettingStatus` aceita `aprovado | ilustrativo | pendente`. O `CLAUDE.md` cita `provisorio`; vale o que o código aceita.
5. **Migration:** `drizzle-kit generate` não cria triggers; tabelas só de inserção precisam deles à mão. Veja `0011` e `0012`.
6. **Processos de desenvolvimento:** `pkill -f "cli.mjs src/server.ts"` para a API (o `tsx` roda como `cli.mjs`); pare só o que você iniciou.
7. **Login de teste:** OTP aparece no log da API em desenvolvimento; renovar token exige `x-nd-client: web`; o refresh token **rota** a cada uso.
8. **Aceleradores:** a função de uso confere área (`kindFitsArea`), teto de parcelas e saldo; nunca duplique essa regra, chame `useAccelerator`.
9. **Reserva de ILE:** retirada e subida de nível respeitam `taxReserve`; toda nova saída de caixa da empresa (salário, compra, financiamento) deve passar por `ensureFreeCash` ou equivalente.
10. **Cliente nunca manda valor de recompensa nem de PP.** O servidor calcula.
11. **Capturas de tela** vão para `docs/assets/<área>/`, e nada de segredo em print (já houve vazamento em imagens do dono: se aparecer, **não copie** e avise para trocar).
12. **Datas e fuso:** use `gameDate(now, tz)`; nunca `new Date()` solto nas regras (quebra testes e fecha o dia errado).

---

## 7. Perguntas abertas ao dono

Faça com `AskUserQuestion`, com a opção recomendada primeiro. Cada resposta vira entrada no `docs/09` e linha no doc do pacote.

**Fase 5**

| # | Pergunta | Recomendada |
|---|---|---|
| Q5.1 | O salário pago a **funcionário NPC** (população virtual) vai para onde? | Para o **Tesouro** como "renda da população", e o Tesouro devolve o consumo via Mercado Nacional (circuito fechado; nenhum Đ some nem nasce). |
| Q5.2 | A 1ª fatia de empregos inclui **cidadão empregado** ou só NPC? | **Só NPC** primeiro; cidadão empregado junto do IR (F5-3). |
| Q5.3 | Quais **setores** vêm depois da cadeia agrícola? | Extrativista (madeira, ferro) + Industrial (aço, máquinas): alimentam melhorias do terreno e a Defesa. |
| Q5.4 | Um cidadão pode ter **mais de uma empresa**? (`cne.max_per_citizen` = 1 hoje) | Manter 1 até o Mercado entre jogadores estabilizar; subir depois. |
| Q5.5 | Quando **aprovar** os valores? | Só depois do simulador (F5-12); o dono revisa o relatório. |
| Q5.6 | **Manutenção** das empresas (doc 01 §12.5) entra como despesa diária? | Sim, simples: `% do valor do nível` por dia, em `settings`. |

**Fase 6**

| # | Pergunta | Recomendada |
|---|---|---|
| Q6.1 | Quem **financia** o Đ e os materiais de uma pesquisa? | O **Tesouro** (depois a conta do Ministério de C&T via SNOP) paga o Đ; **materiais vêm de empresas** por compra pública. Cidadãos/empresas podem **apoiar** com aportes. |
| Q6.2 | **Quem é dono** de universidades e laboratórios? | **Estado** na 1ª fatia; empresas do setor Tecnológico e universidades privadas depois. |
| Q6.3 | O **Đ do cientista** entra no teto diário geral ou tem **teto próprio** (como o Quiz Diário)? | **Teto próprio** (`research.reward_cap`), para não competir com os mini jogos. |
| Q6.4 | Cancelar um projeto na fila **devolve** o Đ? | Devolve 100% se ainda `fila`; depois de ativo, não cancela. |
| Q6.5 | Como o PP passivo se **distribui** entre projetos ativos? | Igualmente por vaga ativa; instalação vinculada a 1 projeto por vez. |
| Q6.6 | O critério de saída usa **Medicina avançada** ou uma tecnologia com gancho já existente? | **Mecanização agrícola** primeiro; Medicina junto do indicador mínimo de saúde (4.6). |
| Q6.7 | **Aceleradores** valem em pesquisa **militar**? | **Não** (alinhado a "aceleradores não valem em combate"); valem na civil. |
| Q6.8 | O **PP ativo** abre para qualquer cidadão antes da carreira científica? | Sim, interino, com teto diário; depois restringir/bonificar pela carreira (`research.require_career`). |
| Q6.9 | Quanto de **conteúdo** na 1ª versão? | A primeira leva da seção 4.5 (≈ 11 tecnologias); completar as 9 áreas na Fatia D. |

---

## 8. Checklist de entrega

Cada pacote só está **pronto** quando:

- [ ] Perguntas relevantes feitas ao dono e respostas registradas.
- [ ] Regra no domínio com **testes** (unitário, integração e, se houver tela, navegador com capturas).
- [ ] Parâmetros novos em `settings` com `unit` e validação.
- [ ] Migration gerada, com triggers nas tabelas só de inserção, e `pnpm -r build` feito.
- [ ] Invariantes verificados: ledger fecha; nada nasce fora do BCD; servidor manda; erros em português; auditoria nas edições de admin.
- [ ] `pnpm test` (com `TEST_DATABASE_URL`), `pnpm typecheck`, `pnpm lint`, `pnpm exec prettier --check .`, `pnpm --filter @nd/web build` verdes.
- [ ] Tela vista no navegador (Playwright), capturas em `docs/assets/<área>/`.
- [ ] **Documentação:** entrada datada em `docs/09`; doc da área (`docs/NN_…`); roadmap `03` (marcar `[x]`, decisões, tabela de pendentes); `CLAUDE.md` (estrutura, jobs, telas, próximos passos); README (tabela de docs e Andamento).
- [ ] Commit em português, com o rodapé de atribuição. Push **só** na branch de trabalho; PR e `main` só quando o dono pedir.
- [ ] Mensagem final ao dono: o que mudou para o jogador, o que testou, o que fica pendente e o que ele precisa fazer no deploy (reimplantar `ilc-api`, `ilc-worker` e `ilc`; migrations rodam ao subir a API).
