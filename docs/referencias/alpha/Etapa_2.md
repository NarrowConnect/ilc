# NAÇÃO DIGITAL — Rebalanceamento do protótipo

**Etapa 2 — Mercado, impostos e população**  
**Data:** 23/12/2026  
**Status:** proposta de configuração para implementação e testes, sujeita a validação.

## 1. Objetivo

Garantir o funcionamento da economia nacional mesmo com poucos jogadores, preservando a relevância das empresas dos cidadãos, o equilíbrio fiscal, a estabilidade monetária e o crescimento populacional.

Esta etapa mantém o Modelo C de gestão econômica, o Sistema de Mercado Gerenciado (SMG) e as competências institucionais do Banco Central Democrata (BCD) estabelecidas na documentação de planejamento da Nação Digital.

## 2. Mercado Nacional

Manter os preços iniciais de referência, mas aplicar diferentes faixas de negociação conforme a categoria econômica de cada produto.

| Produto | Preço de referência inicial | Categoria | Variação permitida | Preço mínimo inicial | Preço máximo inicial |
|---|---:|---|---:|---:|---:|
| Trigo | Đ0,20 | Comum | ±30% | Đ0,14 | Đ0,26 |
| Madeira | Đ0,30 | Comum | ±30% | Đ0,21 | Đ0,39 |
| Minério | Đ0,40 | Comum | ±30% | Đ0,28 | Đ0,52 |
| Pão | Đ0,40 | Essencial | ±20% | Đ0,32 | Đ0,48 |
| Farinha | Đ0,50 | Essencial | ±20% | Đ0,40 | Đ0,60 |
| Tábua | Đ0,80 | Essencial | ±20% | Đ0,64 | Đ0,96 |
| Aço | Đ1,50 | Estratégico | ±15% | Đ1,275 | Đ1,725 |

Os produtos comuns terão maior liberdade comercial. Os essenciais possuirão limites mais restritos para favorecer o abastecimento, enquanto os estratégicos serão submetidos a maior regulação estatal dentro do jogo.

Os limites mínimo e máximo são calculados sobre o preço de referência vigente, e não necessariamente sobre o preço inicial.

**Fórmulas:**

- Preço mínimo = preço de referência × (1 − percentual de variação).
- Preço máximo = preço de referência × (1 + percentual de variação).

### 2.1. Regras comerciais

- Máximo de 10 ordens abertas por jogador.
- Preço de referência baseado nas últimas 20 negociações válidas e concluídas entre jogadores.
- Atualização do preço de referência limitada a uma variação acumulada de 5% por dia real, para cima ou para baixo.
- Quando não houver negociações suficientes, manter a referência anterior.
- Transações artificiais e negociações dos próprios NPCs não devem alterar diretamente o preço de referência.
- A precisão e a regra de arredondamento dos preços unitários devem ser definidas na implementação. Os valores ilustrativos podem conter três casas decimais.

## 3. Participação dos NPCs na economia

Os NPCs atuarão como consumidores e fornecedores virtuais para garantir a continuidade do mercado enquanto o número de jogadores for reduzido.

À medida que as empresas dos jogadores ampliarem sua participação, a oferta efetiva dos NPCs deverá ser reduzida. A finalidade é complementar a economia, e não substituir os produtores humanos.

### 3.1. Oferta máxima diária inicial dos NPCs

| Produto | Quantidade máxima por dia real |
|---|---:|
| Trigo | 2.000 |
| Madeira | 1.500 |
| Minério | 1.500 |
| Farinha | 1.000 |

Essas quantidades representam limites máximos iniciais, não uma obrigação de ofertar integralmente todos os produtos. A oferta efetiva poderá diminuir conforme a disponibilidade de mercadorias produzidas pelos jogadores. A fórmula exata dessa redução será validada durante os testes.

### 3.2. Política de preços dos NPCs

| Categoria | Preço de compra pelo NPC | Preço de venda pelo NPC |
|---|---:|---:|
| Comum | 20% abaixo da referência | 20% acima da referência |
| Essencial | 15% abaixo da referência | 15% acima da referência |
| Estratégico | 10% abaixo da referência | 10% acima da referência |

**Fórmulas:**

- Preço de compra pelo NPC = preço de referência × (1 − margem da categoria).
- Preço de venda pelo NPC = preço de referência × (1 + margem da categoria).

### 3.3. Exemplo prático: farinha

| Operação | Preço por unidade |
|---|---:|
| NPC compra farinha de um jogador | Đ0,425 |
| Preço de referência entre jogadores | Đ0,50 |
| NPC vende farinha a um jogador | Đ0,575 |

Dessa forma, negociar diretamente com outros cidadãos tende a ser mais vantajoso. Os NPCs servirão como alternativa quando não houver fornecedores ou compradores suficientes.

As compras dos NPCs deverão respeitar a demanda disponível e os limites do fundo de operação, evitando a criação ilimitada de dinheiro. Os preços de compra e venda se aplicarão apenas aos produtos efetivamente negociados pelo sistema de NPCs.

## 4. População e demanda nacional

### 4.1. Parâmetros iniciais

| Configuração | Valor proposto |
|---|---:|
| População inicial | 100.000 habitantes virtuais |
| População economicamente ativa | 60% |
| Crescimento populacional | 2% por ano virtual |
| Duração de um ano virtual | 4 dias reais |

Os habitantes simulados são distintos dos jogadores reais e responsáveis por gerar demanda econômica, mão de obra e necessidades nacionais. A população economicamente ativa não corresponde automaticamente ao número de cidadãos cadastrados ou de pessoas disponíveis para recrutamento militar.

A proposta inicial é atualizar a população a cada ano virtual, mediante crescimento composto de 2% sobre a população anterior. As quantidades exibidas podem ser arredondadas para habitantes inteiros.

**Exemplo:** após o primeiro ano virtual (quatro dias reais), a população de 100.000 passa a 102.000 habitantes, dos quais 61.200 serão economicamente ativos se for mantida a proporção de 60%.

### 4.2. Demanda econômica dos NPCs

Interpretar os parâmetros de demanda existentes como quantidades por mil habitantes a cada dia real.

| Produto | Demanda diária por 1.000 habitantes | Demanda inicial para 100.000 habitantes | Demanda para 200.000 habitantes |
|---|---:|---:|---:|
| Pão | 20 | 2.000 | 4.000 |
| Trigo | 10 | 1.000 | 2.000 |
| Farinha | 10 | 1.000 | 2.000 |
| Tábua | 10 | 1.000 | 2.000 |
| Aço | 8 | 800 | 1.600 |

**Fórmula:** demanda diária = população virtual × demanda por mil habitantes ÷ 1.000.

Exemplo: a demanda de pão para 100.000 habitantes será de 2.000 unidades por dia real. Essa quantidade representa a demanda simulada, sujeita ao orçamento e à disponibilidade do mercado, e não a uma venda garantida a cada empresa.

### 4.3. Evolução populacional

No primeiro teste, manter o crescimento populacional fixo em 2% por ano virtual para facilitar a avaliação do mercado.

Em etapas futuras, poderão ser acrescentados fatores que influenciem o crescimento populacional:

- Saúde pública.
- Disponibilidade de alimentos.
- Disponibilidade de moradias.
- Infraestrutura.
- Imigração entre as nações fictícias.

Conforme a população crescer, haverá maior necessidade de produção agrícola, industrial e outras atividades econômicas.

## 5. Sistema Tributário Nacional (STN)

Preservar as alíquotas originalmente planejadas para a economia virtual.

| Tributo | Base de incidência | Alíquota | Cobrança proposta |
|---|---|---:|---|
| IC — Imposto sobre Comercialização | Vendas comerciais de produtos e serviços | 5% | No momento da venda |
| ILE — Imposto sobre Lucro Empresarial | Lucro empresarial tributável | 10% | A cada 30 dias reais |
| IPI — Imposto sobre Patrimônio Imobiliário | Imóveis não isentos | 0,5% | A cada 30 dias reais |
| IR — Imposto sobre a Renda | Renda profissional tributável | Progressiva | A cada 30 dias reais |

### 5.1. Imposto sobre a Renda (IR)

O imposto será progressivo, incidindo somente sobre a parcela de renda correspondente a cada faixa e não sobre todo o valor recebido.

| Parcela da renda tributável no período | Alíquota marginal |
|---|---:|
| Até Đ1.000 | Isenta |
| Acima de Đ1.000 até Đ3.000 | 5% |
| Acima de Đ3.000 até Đ10.000 | 10% |
| Acima de Đ10.000 | 15% |

**Exemplo de cálculo — renda tributável de Đ5.000:**

- Primeiros Đ1.000: isentos.
- Próximos Đ2.000 × 5% = Đ100.
- Próximos Đ2.000 × 10% = Đ200.
- Imposto total: Đ300.
- Renda líquida: Đ4.700.
- Alíquota efetiva: 6%.

| Renda tributável | IR devido | Renda líquida |
|---:|---:|---:|
| Đ1.000 | Đ0 | Đ1.000 |
| Đ3.000 | Đ100 | Đ2.900 |
| Đ5.000 | Đ300 | Đ4.700 |
| Đ10.000 | Đ800 | Đ9.200 |
| Đ30.000 | Đ3.800 | Đ26.200 |

### 5.2. Isenções propostas

- Saldo inicial de Đ500.
- PRBC garantido e complementar.
- Recompensas de minigames.
- Recompensas do Quiz Diário.
- Premiações de campeonatos.
- Primeira residência (isenção do IPI).

### 5.3. Frequência de cobrança

Como quatro dias reais correspondem a um ano virtual, um mês do calendário fictício teria apenas oito horas. Utilizar esse intervalo para a cobrança de impostos periódicos tornaria a progressão excessivamente punitiva e tornaria inadequadas as faixas de renda atuais.

Por isso, propõe-se que o fechamento contábil do IR, do ILE e do IPI ocorra a cada 30 dias reais, independentemente do calendário do mundo virtual. O IC será recolhido no momento da venda.

Preserva-se o Modelo C de cobrança tributária: simplificação para o cidadão comum, demonstrativos e fechamento contábil para as empresas, transparência e possibilidade de contestação de lançamentos incorretos. A tributação e os registros referem-se exclusivamente à economia do jogo.

## 6. Tributação empresarial na prática

Simulação de um ciclo de produção de um moinho, já considerando a correção da Etapa 1: 100 unidades de trigo transformadas em 80 unidades de farinha, com toda a produção vendida aos preços de referência.

| Operação | Valor |
|---|---:|
| Receita de venda de 80 unidades de farinha | +Đ40,00 |
| Compra de 100 unidades de trigo | −Đ20,00 |
| IC de 5% sobre a receita comercial | −Đ2,00 |
| Margem operacional antes da folha | Đ18,00 |
| Folha salarial (até 60% da margem, neste exemplo o máximo) | −Đ10,80 |
| Lucro antes do ILE | Đ7,20 |
| Provisão do ILE (10% do lucro) | −Đ0,72 |
| **Lucro líquido estimado** | **Đ6,48** |

A proposta da Etapa 1 de folha salarial variável de até 60% da margem operacional efetivamente realizada permanece válida. Para esse cálculo, o custo dos insumos e o IC são descontados antes da folha, e a folha é deduzida antes da apuração do lucro empresarial tributável.

O ILE de Đ0,72 é uma provisão ilustrativa por ciclo. A cobrança efetiva depende do lucro tributável apurado no fechamento contábil. O exemplo não considera bônus, outras despesas empresariais ou variações nos preços de mercado.

## 7. Banco Central Democrata (BCD)

Manter a emissão inicial aprovada de **Đ10.000.000**. Em vez de colocar todo o dinheiro imediatamente em circulação entre os jogadores, propõe-se a seguinte distribuição inicial:

| Destinação | Percentual | Valor |
|---|---:|---:|
| Reserva do Banco Central | 80% | Đ8.000.000 |
| Tesouro Nacional | 15% | Đ1.500.000 |
| Fundo de operação dos NPCs | 5% | Đ500.000 |
| **Total** | **100%** | **Đ10.000.000** |

O saldo inicial dos novos jogadores, as recompensas financiadas pelo Estado e o PRBC poderão ser pagos a partir de fundos públicos autorizados, preservando o teto de recompensas estabelecido na Etapa 1.

As operações dos NPCs utilizarão seu fundo próprio. Pagamentos, vendas e tributos que movimentam Democratas já existentes não equivalem a novas emissões. Novas emissões monetárias deverão ser controladas pelo BCD, respeitando suas competências e as regras da economia fictícia.

## 8. Inflação

A inflação será medida pela variação do custo de uma cesta fixa de produtos, utilizando os preços efetivamente transacionados ou referências válidas quando não houver dados suficientes.

### 8.1. Cesta de referência

| Produto | Quantidade | Preço inicial por unidade | Valor na cesta |
|---|---:|---:|---:|
| Pão | 5 | Đ0,40 | Đ2,00 |
| Trigo | 3 | Đ0,20 | Đ0,60 |
| Farinha | 3 | Đ0,50 | Đ1,50 |
| Aço | 2 | Đ1,50 | Đ3,00 |
| Tábua | 2 | Đ0,80 | Đ1,60 |
| Madeira | 1 | Đ0,30 | Đ0,30 |
| Minério | 1 | Đ0,40 | Đ0,40 |
| **Total inicial** | | | **Đ9,40** |

**Fórmula:** inflação do período (%) = [(valor atual da cesta ÷ valor da cesta no início do período) − 1] × 100.

### 8.2. Indicadores de estabilidade

| Classificação | Variação | Limite aproximado da cesta, partindo de Đ9,40 |
|---|---|---:|
| Deflação | Abaixo de 0% | Abaixo de Đ9,40 |
| Estabilidade | De 0% até 2% | Até Đ9,59 |
| Atenção | Acima de 2% até 5% | Até Đ9,87 |
| Instabilidade | Acima de 5% até 10% | Até Đ10,34 |
| Crise inflacionária | Acima de 10% | Acima de Đ10,34 |

Os valores monetários da tabela são ilustrativos e arredondados. A classificação deverá utilizar a variação percentual calculada com a precisão interna, sem depender dos arredondamentos exibidos.

Utilizar períodos de 30 dias reais para o indicador oficial e acompanhar diariamente os preços durante os testes. O crescimento da quantidade de Democratas em circulação deverá ser acompanhado separadamente, sem ser confundido com inflação.

## 9. Orçamento público

Manter a distribuição atualmente configurada, que totaliza 100% do orçamento autorizado.

| Destinação | Percentual |
|---|---:|
| Renda cidadã | 15% |
| Defesa | 15% |
| Salários públicos | 15% |
| Infraestrutura | 12% |
| Saúde | 10% |
| Educação | 10% |
| Desenvolvimento | 8% |
| Reserva | 7% |
| Ciência | 5% |
| Esporte e cultura | 3% |
| **Total** | **100%** |

Manter o limite de Đ5.000 para caracterização das despesas de grande porte, sujeitas à autorização institucional prevista. A emissão monetária não deve ser confundida com arrecadação pública ou autorização automática para realizar despesas.

## 10. Resumo das configurações propostas

| Configuração | Proposta para o teste |
|---|---|
| Preços iniciais | Manter |
| Faixa de preços de produtos comuns | ±30% |
| Faixa de preços de produtos essenciais | ±20% |
| Faixa de preços de produtos estratégicos | ±15% |
| Atualização do preço de referência | Até 5% por dia real |
| Ordens abertas por jogador | 10 |
| Participação dos NPCs | Reduzir conforme a oferta dos jogadores crescer |
| População inicial | 100.000 habitantes virtuais |
| População economicamente ativa | 60% |
| Crescimento populacional | 2% por ano virtual |
| Calendário | 1 ano virtual = 4 dias reais |
| Alíquotas tributárias | Manter |
| Fechamento periódico de IR, ILE e IPI | 30 dias reais |
| Emissão inicial | Đ10 milhões |
| Distribuição monetária inicial | 80% BCD / 15% Tesouro / 5% NPCs |
| Período oficial de medição da inflação | 30 dias reais |
| Orçamento público | Manter |

## 11. Validação no protótipo

Durante o período de testes, observar a disponibilidade de produtos, a participação dos NPCs, o volume de transações entre jogadores, os preços de referência, o saldo do Tesouro, a situação financeira das empresas e a evolução da demanda populacional. No teste inicial de sete dias reais, acompanhar os indicadores diários e simular um fechamento tributário de 30 dias separadamente, sem cobrar impostos periódicos antecipadamente dos jogadores.

As novas faixas de preços, a distribuição monetária inicial e os períodos de cobrança e medição constituem propostas de balanceamento, ainda não validadas por testes reais. Os cálculos apresentados são exemplos baseados nos parâmetros fornecidos, não garantias de desempenho econômico do jogo.

**Próxima etapa:** Rebalanceamento de carreiras, XP e promoções.
