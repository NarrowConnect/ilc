# 15 — Tributos das empresas (IC e ILE)

> **Alpha 1.0 (24/12/2026):** ILE, IPI e IR são cobrados a cada 30 dias reais; o ILE do dia é só provisão. Onde este texto divergir, vale o [doc 40](40_ALPHA_1_0.md).

Terceira frente da Fase 5. As empresas passam a devolver parte do que ganham ao Tesouro, como pede o doc 01 (seção 14): o dinheiro circula do BCD ao Tesouro, aos cidadãos e às empresas e volta pelos tributos. Tributo é **transferência**, não retirada de moeda.

## 1. Decisões do dono (18/12/2026)

| Tema | Decisão |
|---|---|
| Próxima frente da Fase 5 | **Tributos e demonstrativo** (antes de funcionários e do mercado entre jogadores). |
| Quando a empresa paga o ILE | **Fechamento diário:** um job fecha cada dia com movimento; havendo lucro, cobra o ILE e grava o demonstrativo. |
| IC nas vendas ao Mercado Nacional | **Sim, em toda venda**, retido na hora e mostrado no recibo. Vale também para o mercado entre jogadores, quando chegar. |
| Carreira militar (proposta de conflito) | **Depois da economia da Fase 5**, como no roadmap. A proposta segue guardada no doc 08. |

As alíquotas são as **sugeridas no doc 01** e estão como `ilustrativo` em `settings`. O admin ajusta em Perfil → Configuração.

## 2. Regras

### IC — imposto sobre a comercialização

- **Base:** o valor bruto de cada venda da empresa.
- **Alíquota:** `tax.ic_bps` (500 = 5%).
- **Cobrança:** retido na venda. O Tesouro paga o valor cheio (`market_sale`) e a empresa devolve o IC no mesmo instante (`tax`), com chave idempotente `npc:<id>:ic`.
- **Arredondamento:** para baixo, a favor do contribuinte (`taxOn`).
- Compra de insumo não paga IC.

### ILE — imposto sobre o lucro da empresa

- **Resultado do dia** = vendas − IC − insumos comprados. Subir de nível é investimento e **não** entra como despesa.
- **ILE** = `tax.ile_bps` (1000 = 10%) do resultado, **só quando há lucro**. Prejuízo não paga e não acumula crédito (por enquanto).
- **Fechamento diário:** o job `cne.close_days` roda toda hora (minuto 5) e fecha cada par empresa + dia **já encerrado** com movimento e sem demonstrativo. Rodar de hora em hora recupera sozinho um dia que ficou para trás.
- O fechamento grava um **demonstrativo** (`company_statements`, append-only) com vendas, IC, insumos, resultado, alíquota, ILE devido e ILE pago.
- **Uma vez só:** índice único (empresa, dia) + chave do ledger `ile:<empresa>:<dia>` + trava da empresa.

### Reserva do ILE

- Enquanto o dia não fecha, o **ILE estimado** dos dias abertos fica **reservado** no caixa.
- **Retirar** e **subir de nível** não podem usar a reserva (erro `TAX_RESERVE`, com o valor disponível na mensagem).
- O caixa nunca fica negativo: se mesmo assim faltar dinheiro no fechamento (por exemplo, depois de comprar muito insumo), cobra-se o que houver e o demonstrativo mostra "ILE pago de devido".

### Fora desta entrega

- **IR** das pessoas (faixas já em `tax.ir_brackets`, regra em `packages/shared/src/rules/ir.ts`): entra com salários e funcionários, que são a renda tributável.
- **IPI** (`tax.ipi_monthly_bps`) sobre imóveis não isentos.
- Isenções detalhadas, ICF e regularização (SIFT).
- Compensação de prejuízo entre dias.

## 3. Implementação

| Parte | Onde |
|---|---|
| Regras puras | `packages/shared/src/companies.ts`: `taxOn`, `dayResult`, `dayIle`, tipo `DayFigures` |
| Parâmetros | `tax.ic_bps` e `tax.ile_bps` (já existiam no catálogo; descrições atualizadas). Validação: alíquota de tributo até 100%. |
| Banco | migration `0012_tributos_empresas`: coluna `npc_market_trades.tax_cents`, índice (empresa, dia) e tabela `company_statements` com trigger append-only |
| Domínio | `packages/core/src/companies.ts`: IC em `tradeWithMarket`; `dayFigures`, `taxReserve`, `closeCompanyDays`, `companyStatementViews`; reserva em `moveCompanyMoney` e `upgradeCompany` |
| Worker | fila `cne.close_days`, cron `5 * * * *` no fuso do jogo |
| API | `GET /companies` traz `today`, `taxReserveCents` e `statements` em cada empresa e `icBps`/`ileBps` na configuração; a venda devolve `taxCents` e `netCents` |
| Painel de economia | `economyReport` passou a mostrar as **entradas** do Tesouro por motivo (tributos, lotes, obras, níveis, insumos) |
| Telas | `Company.tsx`: recibo da venda com o IC, reserva no Dinheiro e aba **Contas** (hoje parcial + dias fechados); `Economy.tsx`: "Entrou no Tesouro" |

### Capturas

| Venda com IC | Reserva do ILE | Contas: hoje |
|---|---|---|
| ![](assets/tributos/venda-com-ic.png) | ![](assets/tributos/dinheiro-reserva.png) | ![](assets/tributos/contas-hoje.png) |

| Contas: dia fechado | Painel do Tesouro |
|---|---|
| ![](assets/tributos/contas-fechado.png) | ![](assets/tributos/economia-tesouro.png) |

### Testes

- `packages/shared/src/companies.test.ts`: IC e ILE (exemplo do doc 01 sem salários), alíquota até 100% e catálogo de settings sem chave repetida.
- `packages/core/src/companies.integration.test.ts`:
  - venda de Đ20 retém Đ1 de IC;
  - reserva de Đ1,90 bloqueia a retirada total;
  - o dia só fecha depois de acabar, e uma vez só;
  - o demonstrativo e o ILE pago batem;
  - dia só com insumo fecha com ILE zero;
  - o demonstrativo não aceita update nem delete;
  - o ledger fecha.
- `apps/api/src/v1.integration.test.ts`: alíquotas na configuração.
- **Navegador:** venda com o recibo do IC, reserva no Dinheiro, aba Contas antes e depois do fechamento e o painel do Tesouro.

---

## 4. IPI mensal (F5-9, 19/12/2026)

- **Regra:** `tax.ipi_monthly_bps` (50 = 0,5% ao mês, `ilustrativo`) sobre o **valor de referência** do imóvel, uma vez por terreno e mês fechado, na carteira do dono para o Tesouro (motivo `tax`, chave `ipi:<terreno>:<AAAA-MM>`).
  - **Residência:** custo acumulado dos níveis construídos em `cnp.build_levels`. A **primeira residência do cidadão é isenta**; um segundo terreno residencial paga.
  - **Lote de empresa:** `cne.lot_price` mais o custo acumulado das melhorias de nível (`cne.levels`, do nível II em diante; o capital inicial é caixa, não imóvel). Empresa encerrada não paga.
- **Sem confisco:** quem não tem saldo paga o que houver (a carteira nunca fica negativa) e o comprovante registra a pendência (`due_cents − paid_cents`). O imóvel continua do dono e a pendência não é cobrada depois: é só registro (doc 01 §13.3).
- **Comprovantes:** tabela `property_tax_statements` (migration 0019), só inserção, índice único por terreno e mês. Cobra-se a partir do mês seguinte ao da criação do terreno, sobre o valor **no momento do fechamento** (não é retroativo ao nível que o imóvel tinha no mês).
- **Job** `tax.monthly_ipi` (worker, minuto 20 de cada hora): fecha os meses encerrados e recupera até 3 meses de atraso.
- **API/tela:** `GET /wallet/property-tax`; Carteira → Patrimônio mostra imóveis, valor mensal, isenção e comprovantes.
- **Testes:** `property-tax.integration.test.ts` (isenção da 1ª residência, lote de empresa, idempotência, segundo imóvel com saldo curto sem confisco).
- **Fica para depois:** IR (F5-3), que precisa de renda de cidadão empregado.
