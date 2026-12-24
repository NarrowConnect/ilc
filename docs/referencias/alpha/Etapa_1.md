# NAÇÃO DIGITAL — Rebalanceamento do protótipo

**Etapa 1 — Economia, recompensas e empresas**  
**Data:** 23/12/2026  
**Status:** proposta inicial para implementação e testes; valores sujeitos a ajustes após o teste.

## 1. Objetivo

O primeiro rebalanceamento visa preservar as mecânicas já aprovadas, garantindo uma economia sustentável e uma progressão significativa para todos os jogadores.

O cidadão comum deve conseguir evoluir sem ingressar obrigatoriamente em uma profissão. Ao mesmo tempo, trabalhar, constituir empresas e desenvolver uma carreira devem oferecer vantagens reais.

A Nação Digital deve ser um jogo de longa duração, no qual adquirir uma casa, abrir uma empresa ou alcançar uma patente elevada represente uma conquista, sem tornar a progressão cansativa.

## 2. Recompensas financeiras

| Configuração | Valor atual | Valor proposto |
|---|---:|---:|
| Saldo inicial | Đ500 | Đ500 |
| Teto global diário | Đ1.200 | Đ300 |
| Minigame comum | Đ200 | Đ20 |
| Quiz diário por acerto | Đ100 | Đ10 |
| Teto do quiz diário | Đ500 | Đ50 |
| Missão profissional | Đ100 | Đ100 |
| Contrato | Đ40 | Đ40 |
| PRBC garantido | Đ10/dia | Đ10/dia |
| PRBC complementar | Đ10/dia | Đ10/dia |

### 2.1. Limites diários de recompensas

- **Minigames:** até cinco partidas remuneradas diariamente, totalizando até Đ100.
- **Quiz diário:** uma partida remunerada por dia, com cinco questões e até Đ50 de recompensa.
- **Missões profissionais:** uma recompensa financeira por dia, de Đ100.
- **Contratos:** até dois contratos remunerados por dia, totalizando até Đ80.
- **PRBC:** mantêm-se os valores garantido e complementar de Đ10 cada, observadas as condições previstas no sistema.

### 2.2. Aplicação do teto global

O teto diário de Đ300 limita as recompensas que criam dinheiro pelas atividades recorrentes do jogo.

Não deve impedir o recebimento de pagamentos provenientes de vendas no mercado, salários pagos pelas empresas ou premiações especiais. As recompensas das atividades que estão sujeitas ao teto não podem ultrapassar Đ300 em conjunto, mesmo que seus limites individuais permitam um total maior.

## 3. Poder de compra e perfis de jogador

### 3.1. Cidadão comum

| Atividade | Ganho diário potencial |
|---|---:|
| Cinco minigames | Đ100 |
| Quiz diário completo | Đ50 |
| PRBC garantido e complementar | Đ20 |
| **Total do perfil exemplificado** | **Đ170** |

### 3.2. Cidadão profissional

| Atividade | Ganho diário potencial |
|---|---:|
| Cinco minigames | Đ100 |
| Quiz diário completo | Đ50 |
| PRBC garantido e complementar | Đ20 |
| Missão profissional | Đ100 |
| **Total do perfil exemplificado** | **Đ270** |

O profissional ainda poderá receber salários, realizar contratos e obter outros pagamentos, observando o teto global quando aplicável.

Os exemplos pressupõem cumprimento integral das atividades indicadas e elegibilidade para o PRBC complementar. São exemplos de ganhos potenciais, não rendimentos garantidos nem limites máximos individuais absolutos.

## 4. Construções residenciais

| Construção | Custo proposto | Tempo de obra | Materiais adicionais |
|---|---:|---:|---|
| Casa simples (nível 1) | Đ500 | 6h | Nenhum |
| Casa média | Đ1.500 | 24h | 100 tábuas |
| Casa grande | Đ4.000 | 72h | 200 tábuas + 40 aço |

Recomenda-se retornar o custo e o tempo da casa simples aos valores originalmente planejados, mantendo os demais níveis.

### 4.1. Simulação de progressão financeira

Considere um jogador com saldo inicial de Đ500, sem despesas, sem rendimentos comerciais e com ganhos diários constantes. A tabela usa os preços de referência de Đ0,80 por tábua e Đ1,50 por aço. Os custos de materiais são acrescentados ao valor monetário da construção.

| Objetivo | Custo estimado total | Cidadão comum (Đ170/dia) | Profissional (Đ270/dia) |
|---|---:|---:|---:|
| Casa simples | Đ500 | Disponível | Disponível |
| Casa média | Đ1.580 | 7 dias | 4 dias |
| Casa grande | Đ4.220 | 22 dias | 14 dias |
| Microempresa + lote | Đ600 | 1 dia | 1 dia |
| Pequena empresa | Đ2.500 | 12 dias | 8 dias |
| Corporação | Đ200.000 | 1.174 dias | 739 dias |

**Fórmula:** dias para acumular = arredondamento para cima de (custo total − saldo disponível) ÷ ganho diário. Quando o saldo já é suficiente, o objetivo está financeiramente disponível.

Esses números ilustram somente a acumulação de dinheiro. Não incluem o tempo de obra, compra adicional de terrenos, requisitos, investimentos anteriores, impostos ou despesas pessoais e empresariais. Empresas de níveis elevados deverão ser financiadas também pelos resultados de suas próprias atividades, e não exclusivamente pelos ganhos pessoais recorrentes.

## 5. Cadeias produtivas

Corrigir o consumo de trigo do moinho, retornando de 10.000 para 100 unidades por ciclo. As demais receitas e tempos de produção permanecem iguais nesta etapa, para que seu desempenho possa ser avaliado durante os testes.

| Empresa | Insumo por ciclo | Produção por ciclo | Tempo |
|---|---|---|---:|
| Fazenda | — | 100 trigo | 8h |
| Moinho | 100 trigo | 80 farinha | 6h |
| Padaria | 40 farinha | 100 pão | 4h |
| Madeireira | — | 100 madeira | 8h |
| Serraria | 100 madeira | 70 tábuas | 6h |
| Mineradora | — | 100 minério | 8h |
| Siderúrgica | 100 minério | 60 aço | 6h |

A configuração atual de 10.000 unidades de trigo por ciclo do moinho exige insumos no valor de Đ2.000 para gerar produtos no valor de Đ40, resultando em prejuízo bruto de Đ1.960 por ciclo, antes de salários e outras despesas. A correção devolve viabilidade inicial à cadeia de alimentos.

## 6. Lucratividade empresarial

A simulação abaixo utiliza os preços de referência do mercado e as quantidades básicas de produção, sem bônus de empresa, atividade ou funcionários.

| Empresa | Receita de venda por ciclo | Custo dos insumos | Margem bruta estimada |
|---|---:|---:|---:|
| Fazenda | Đ20 | Đ0 | Đ20 |
| Moinho | Đ40 | Đ20 | Đ20 |
| Padaria | Đ40 | Đ20 | Đ20 |
| Madeireira | Đ30 | Đ0 | Đ30 |
| Serraria | Đ56 | Đ30 | Đ26 |
| Mineradora | Đ40 | Đ0 | Đ40 |
| Siderúrgica | Đ90 | Đ40 | Đ50 |

**Observação:** as margens acima não representam lucro líquido. Não consideram salários, impostos, manutenção, aquisição de terrenos, desperdício de insumos ou produtos não vendidos.

### 6.1. Folha salarial

Testar uma folha de pagamento correspondente a até **60% da margem operacional efetivamente realizada**, distribuída entre os funcionários ativos.

- A remuneração será variável no protótipo, de acordo com os resultados da empresa.
- Os salários de referência informados na configuração original servirão como indicadores, e não como valores garantidos a cada ciclo.
- A folha não deve provocar prejuízo automático nas empresas por causa de salários incompatíveis com suas receitas.
- A definição detalhada de periodicidade, distribuição e remuneração será refinada após os testes.

## 7. Período de testes

**Duração sugerida: sete dias reais.**

Durante o período, avaliar:

1. Quantos Democratas os jogadores acumulam diariamente.
2. Quanto tempo levam para construir sua primeira casa.
3. Quanto tempo levam para abrir a primeira empresa.
4. Se as empresas conseguem vender seus produtos e remunerar os funcionários.
5. Se existem produtos em falta ou em excesso no mercado.
6. Se as carreiras permanecem atrativas em relação às atividades do cidadão comum.
7. Se os tempos de espera são interessantes ou frustrantes.

## 8. Plano geral de rebalanceamento

| Etapa | Sistema | Status |
|---|---|---|
| 1 | Economia, recompensas e empresas | Proposto para testes |
| 2 | Mercado, impostos e população | Próxima etapa |
| 3 | Carreiras, XP e promoções | A desenvolver |
| 4 | Pesquisas e aceleradores | A desenvolver |
| 5 | Sistema militar e combates | A desenvolver |
| 6 | Testes integrados e ajustes finais | A desenvolver |

## 9. Considerações finais

Os valores deste documento constituem uma proposta inicial de balanceamento e ainda não foram validados em partidas reais. A implementação deve priorizar o fluxo econômico e a experiência dos jogadores, antes da adição de novas mecânicas.

Ao término do primeiro período de testes, os resultados deverão orientar os próximos ajustes e o rebalanceamento das demais áreas da Nação Digital.
