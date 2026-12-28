# 19 — Simulador de economia offline

> **Alpha 1.0 (24/12/2026):** os bots seguem os valores da Alpha e o simulador cobra o IR e atualiza as referências. Resultados novos no doc 40, seção 5. Onde este texto divergir, vale o [doc 40](40_ALPHA_1_0.md).

Entregue em 19/12/2026 (Fase 5, F5-12, o pacote que fecha a fase). Plano: `docs/16_PLANO_FASES_5_E_6.md`.

## 1. Como rodar

```bash
pg_ctlcluster 16 main start
TEST_DATABASE_URL=postgres://nd:nd@localhost:5432/nd_test pnpm sim --days 30 --bots 200
# opções: --seed N (padrão 1), --out pasta (padrão docs/assets/simulacao)
# bairro vivo (doc 53): --town 1 abre o bairro; --mills 1 garante serraria e siderúrgica, --mills 2 tira as duas; --quota 1 usa os recursos do dia
# empresa que cresce (doc 53, etapa 5): --expand 1 deixa os bots ampliarem; colunas stages e breadSold
# porto e trem (doc 53, etapa 6): --port 1 começa com os dois prontos; colunas tradeFundCents, ships, exportedCents, byTrain e importsCents
# aeroporto (doc 53, etapa 7): --air 1, 2 ou 3 começa com o porto e o aeroporto nesse nível; colunas flights e byPlane
# salários das carreiras (doc 21): --salary 1; coluna careerSalaryCents
# móveis e máquinas (doc 53, etapa 8): --goods 1 faz os bots usarem pão especial, máquinas e enfeites; colunas goodsSold, machinesOn e furniture
```

O pacote é `scripts/sim` (`@nd/sim`, entrou no workspace `scripts/*`). Usa um banco temporário derivado de `TEST_DATABASE_URL` (`…_sim`, recriado a cada execução) e chama as **funções de domínio reais**: `completeOnboarding`, `openCompany`, `startRun`, `completeDueRuns`, `tradeWithMarket`, `moveCompanyMoney`, `upgradeCompany`, `hireStaff`, `payGuaranteedIncome`, `populationDaily`, `closeCompanyDays`, `closePropertyTaxMonths` e `economySnapshot`. Nenhuma regra de economia é reimplementada. Todas as regras já recebem `now`, então o relógio é simulado (3 passos por dia, a cada 8 h).

Saídas: `<out>/sim-<dias>d-<bots>b-s<semente>.csv` (uma linha por dia) e `.json` (resumo e violações). Código de saída 1 se alguma invariante falhar.

## 2. Bots

| Perfil | Parte | Comportamento |
|---|---|---|
| Ativo | 50% | Abre empresa quando a carteira chega a Đ600, produz sem parar, vende tudo ao Mercado Nacional, compra insumo quando falta, aporta/retira caixa. |
| Especulador | 20% | Como o ativo, e reinveste: sobe de nível e contrata funcionário quando o caixa passa de Đ1.500. |
| Ocioso | 30% | Só recebe renda cidadã e recompensas; não abre empresa. |

**Renda de atividades.** O simulador não joga quizzes. Cada bot recebe uma recompensa diária simulada por perfil (ativo Đ60, especulador Đ40, ocioso Đ10, motivo `reward`, a partir do Tesouro). **Isso é um parâmetro do simulador, não um valor do jogo**; o teto real é `rewards.daily_cap`.

## 3. Invariantes verificadas todo dia

- `checkLedger`: o ledger fecha e **nenhum Đ nasce fora do BCD** (emitido = circulando).
- O Tesouro nunca fica negativo.
- Nenhuma conta, exceto a de emissão, fica com saldo negativo.

## 4. Resultado da primeira execução (30 dias, 200 bots, semente 1)

Arquivos: `docs/assets/simulacao/sim-30d-200b-s1.{csv,json}`. Duração: 226 s. **Nenhuma invariante violada** nos 30 dias.

| Indicador | Valor |
|---|---|
| Empresas ativas (dia 1 em diante) | 141 (nenhuma em recuperação ou encerrada) |
| Emitido pelo BCD | Đ10.000.000,00 (constante, sem emissão nova) |
| Circulação (cidadãos + empresas) | Đ110.230 → Đ405.939 (+268%) |
| Saldo do Tesouro | Đ9.889.770 → Đ9.594.061 (−Đ295,7 mil em 30 dias, 3,0% do capital inicial) |
| Tributos arrecadados (IC, ILE, IPI) | Đ3.018,80 |
| PIB virtual (Mercado, por dia) | Đ1.446 em regime (pico Đ4.270 no 3º dia) |
| Funcionários contratados | 0 |
| Inflação da cesta | 0 bps em todos os dias (faixa Estável) |
| População virtual | 100.000 → 115.438 |

## 5. O que a simulação mostrou (para a decisão do dono, Q5.5)

1. **O Tesouro financia a economia sem risco no horizonte de 30 dias.** A renda cidadã mais as recompensas custam cerca de Đ10 mil por dia a 200 cidadãos; o Tesouro caiu 3,0%. A projeção linear dura décadas, mas **a emissão do BCD deve ser acompanhada** quando a base de jogadores real crescer.
2. **A inflação da cesta não enxerga a expansão monetária.** Os preços do Mercado Nacional são fixos (`market.reference_prices`) e ninguém negocia entre jogadores nos bots, então o índice fica em 0%, enquanto a circulação sobe 268%. O índice só se move com eventos ou negociação entre jogadores. **Recomendação:** acrescentar ao painel a razão circulação ÷ PIB como alerta complementar, e/ou deixar o preço do Mercado Nacional reagir à saturação da cota (hoje só a oferta recua, F5-5).
3. **A receita das empresas é limitada pela cota nacional do Mercado.** O PIB cai de Đ4.270 para Đ1.446 por dia e fica ali: 141 empresas dividem a cota diária de demanda por produto. O resultado por empresa é de poucos Đ por dia, e **nenhum especulador chega ao caixa de Đ1.500**, por isso não há funcionários nem níveis novos. Antes de aprovar `market.npc_demand_per_1000` e os preços, o dono precisa decidir se quer essa escassez (competição pela cota) ou mais demanda.
4. **Tributos recapturam cerca de 1% do que o Tesouro injeta** (Đ3 mil contra Đ296 mil). Com poucos lucros tributáveis (ILE) e um mês só de IPI, o Tesouro é essencialmente emissor líquido. Rever `tax.*` só faz sentido depois de definir (3).
5. **Falências não apareceram** (insolvência exige dias sem caixa para a folha, e não houve folha). A falência e a recuperação seguem cobertas pelos testes, não pelo simulador.

## 5b. Pesquisa na simulação (Fase 6, F6-11)

O simulador cria 2 universidades e 1 laboratório do Estado, distribui Đ30.000 ao orçamento a cada 5 dias e o admin simulado inicia a pesquisa disponível de menor meta (fila de até uma além das vagas). Os bots ativos jogam a Análise de Dados uma vez por dia, acertando ~70%. Colunas novas no CSV: `techsUnlocked`, `researchProjects`, `ppActive`, `ppPassive`, `healthIndex`, `researchSpentCents`, `researchRewardCents`.

- **Antes (60 PP/h por universidade e 40 por laboratório, sem teto por projeto):** `sim-30d-200b-s1-pesquisa-antes.*`. O PP passivo enchia a meta em horas e o PP ativo era 0: o prazo mínimo (`baseSeconds`) era o único limite. Como cada bot ativo podia dar até 150 PP/dia, 100 jogadores somariam ~15.000 PP/dia, o que desbloquearia qualquer tecnologia em horas.
- **Calibragem aplicada:** `research.pp_per_hour` = universidade 12 e laboratório 8; novo teto nacional de PP ativo por projeto por dia, `research.active_pp_project_daily_cap` = 250.
- **Depois (60 dias, 200 bots, semente 1):** `sim-60d-200b-s1.*`. 11 tecnologias desbloqueadas em 60 dias (uma a cada ~5,5 dias), PP ativo ≈ 35% do total (2.318 de 6.599), Đ gasto em pesquisa Đ15.900, Đ pagos aos cientistas Đ10.072 (cerca de Đ100 por jogador ativo), índice de saúde 50 → 56. Nenhuma invariante violada; a economia continuou estável.
- **Para o dono decidir:** o ritmo desejado de pesquisa (hoje ~1 tecnologia a cada 5 dias com 3 instalações; mais universidades aceleram) e o Đ pago por partida.

## 5c. Salários das carreiras (28/12/2026)

`--salary 1`: 21 dos 30 participantes entram numa carreira e sobem no ritmo mais rápido possível, com as vagas valendo. É o pior caso para o Tesouro. 45 dias, semente 1.

| No dia 45 | Sem salário | Com salário |
| --- | --- | --- |
| Tesouro | Đ1.106.985 | Đ877.156 |
| Dinheiro com cidadãos e empresas | Đ316.349 | Đ546.177 |
| Salários pagos | – | Đ237.635 |
| Impostos recolhidos | Đ28.125 | Đ35.931 |

- O livro de contas fechou todos os dias, sem conta negativa. Inflação da cesta em zero, com o mesmo limite do item 2 da seção 5.
- Com todos no topo, a folha é de cerca de Đ8 mil por dia, e o Tesouro cai Đ17 mil por dia. Ele chegaria aos Đ200 mil em cerca de 40 dias mais, e aí a Reserva de Đ8 milhões começa a repor.
- **Com muita gente, a folha pesa mais.** Antes de abrir o jogo ao público, vale rever `careers.salaries` ou criar mais gastos.

**Sem polícia e bombeiros (28/12/2026, doc 57, etapa 2):** mesma simulação, com as mesmas pessoas em seis carreiras. No dia 45, o Tesouro fica em Đ870.666 e os salários somam Đ244.655, cerca de 3% a mais, porque as outras carreiras pagam melhor. Inflação da cesta em zero e nenhuma conta negativa. O simulador não joga os Chamados: eles não emitem Đ a mais por dia, porque usam as mesmas partidas pagas dos mini jogos.

**Com coleta e saúde (28/12/2026, doc 57, etapa 3):** a mesma simulação dá números iguais, porque os jogos novos usam as mesmas partidas pagas. Com o bairro aberto (`--town 1 --mills 1`, 45 dias, 30 participantes, sem salários), oito obras ficam prontas, a produção termina com +4% e o Tesouro em Đ1.106.903, praticamente o mesmo de sem o bairro (Đ1.106.985). Inflação da cesta em zero e nenhuma conta negativa. Os pontos dos Chamados não entram nesta conta, porque o simulador não os joga.

**Com ônibus e táxi (28/12/2026, doc 57, etapa 4):** com salários, números iguais de novo (Tesouro em Đ870.666). Com o bairro aberto, oito obras prontas, produção com +4% e Tesouro em Đ1.106.886. Inflação da cesta em zero e nenhuma conta negativa.

## 6. Valores: nada foi aprovado

Todos os parâmetros seguem `ilustrativo`. **Aprovar é decisão do dono** (Q5.5). Pontos a decidir com base neste relatório: demanda e preços do Mercado Nacional (item 3), indicador complementar de inflação (item 2), teto diário de recompensas (item 1).

## 7. Limites do simulador

- Bots não jogam mini jogos nem quizzes (recompensa modelada), não negociam no mercado entre jogadores nem fazem ordens, não constroem no terreno e não usam aceleradores.
- O relógio de eventos econômicos, da data de criação dos terrenos (IPI) e dos `created_at` do banco é o real; só as regras que recebem `now` usam o relógio simulado.
- Uma semente fixa reproduz a mesma execução; variar `--seed` mede a sensibilidade.
