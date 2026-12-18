# 14 — Empresas (CNE), produção e Mercado Nacional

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
- **Iniciar ciclo:** gasta o insumo do estoque da empresa e termina em `finish_at`. É um ciclo aberto por empresa.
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
- O tributo (ILE 10%) entra com o item *Tributos*.

## 3. Pendências conhecidas

- Mercado entre jogadores (SMG), com ordens de compra e venda e preço pelas transações.
- Funcionários e Central de Empregos.
- Tributos (ILE, IC, IR) e demonstrativo diário.
- Crescimento da população virtual (4 dias reais = 1 ano).
- Redução automática do Mercado Nacional conforme cresce a produção dos jogadores.
- Outros setores.
- Falência e recuperação.

## 4. Implementação

*(Preenchido a cada entrega: tabelas, rotas, telas, testes e capturas.)*
