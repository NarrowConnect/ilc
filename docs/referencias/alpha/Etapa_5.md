# NAÇÃO DIGITAL — Validação do protótipo

**Etapa 5 — Sistema militar e combates**  
**Data:** 23/12/2026  
**Status:** validação das configurações atuais; alterações condicionadas aos resultados dos testes.

## 1. Objetivo

Validar o equilíbrio do sistema militar da Nação Digital sem reformular as mecânicas que já foram desenvolvidas. O sistema possui uma base promissora, com unidades distintas, treinamento, gestão de efetivo, manutenção, logística, hierarquia, atividades profissionais e conflitos persistentes no mundo fictício do jogo.

A prioridade desta etapa será verificar a integração com a população, a economia, a indústria, a pesquisa e a progressão profissional. Os atributos existentes serão preservados inicialmente; mudanças posteriores dependerão dos resultados dos testes.

## 2. Equilíbrio das divisões

Manter as características atualmente configuradas para as quatro divisões iniciais.

| Divisão | Custo | Ataque | Defesa | Manutenção | Efetivo | Mobilidade | Treinamento |
|---|---:|---:|---:|---:|---:|---:|---:|
| Infantaria | 120 | 6 | 9 | 0,8 | 12 | 1 | 6h |
| Motorizada | 190 | 7 | 7 | 1,3 | 10 | 2 | 10h |
| Mecanizada | 320 | 10 | 10 | 2,2 | 10 | 1,8 | 16h |
| Blindada | 480 | 14 | 9 | 3,2 | 8 | 1,4 | 24h |

Os valores de custo, efetivo, mobilidade, ataque, defesa e manutenção representam parâmetros abstratos do jogo. A unidade monetária ou material dos custos e da manutenção deverá corresponder à implementação existente.

### 2.1. Identidade das divisões

- **Infantaria:** baixo custo e boa capacidade defensiva.
- **Motorizada:** maior mobilidade.
- **Mecanizada:** equilíbrio entre ataque e defesa.
- **Blindada:** maior poder ofensivo individual, acompanhado de custo e manutenção elevados.

Os testes deverão verificar se todas as divisões permanecem úteis em diferentes situações do jogo, considerando custo, atributos, tempo, mobilidade e disponibilidade de recursos. Não se recomenda alterar os números antes de observar o desempenho do protótipo.

## 3. Mão de obra militar

O treinamento de unidades deverá depender da população disponível, dos equipamentos produzidos e da capacidade nacional de treinamento, conforme a proposta original do projeto.

A população deve ser integrada ao sistema de efetivo militar. Como hipótese inicial para teste, propõe-se uma capacidade de pontos de efetivo equivalente numericamente a 1% da população economicamente ativa.

Esses pontos representam uma unidade abstrata de mão de obra dentro do jogo, e não uma quantidade literal de soldados ou uma proporção de recrutamento do mundo real.

### 3.1. Configuração de referência

| Indicador | Valor inicial |
|---|---:|
| População virtual | 100.000 habitantes |
| População economicamente ativa | 60% |
| População economicamente ativa (quantidade) | 60.000 |
| Coeficiente de capacidade de efetivo para teste | 1% |
| Capacidade total de efetivo militar | 600 pontos |

**Fórmula proposta:** capacidade de efetivo militar = arredondamento para baixo de (população virtual × 0,60 × 0,01).

### 3.2. Capacidade teórica de treinamento

| Divisão | Efetivo exigido | Capacidade teórica com 600 pontos disponíveis |
|---|---:|---:|
| Infantaria | 12 | 50 divisões |
| Motorizada | 10 | 60 divisões |
| Mecanizada | 10 | 60 divisões |
| Blindada | 8 | 75 divisões |

Esses valores são cenários separados: cada linha pressupõe que toda a capacidade de efetivo disponível seja destinada a um único tipo de divisão, sem considerar unidades já existentes, custos, materiais ou equipamentos. Não representam uma quantidade de divisões entregue automaticamente à nação.

### 3.3. Integração com a população

- Os pontos de efetivo serão reservados no início do treinamento para impedir a utilização duplicada da mesma capacidade.
- A capacidade total aumentará conforme a população nacional crescer.
- Unidades já existentes e treinamentos em andamento deverão ser considerados ao calcular a capacidade ainda disponível.
- O percentual de 1% é uma hipótese de teste, não uma configuração definitiva. Deverá ser ajustado caso a capacidade de treinamento se mostre excessiva ou insuficiente.

A proposta preserva o crescimento contínuo das Forças Armadas, condicionado à mão de obra e aos recursos do jogo, sem estabelecer uma quantidade total fixa de unidades independente da população.

## 4. Treinamento, mobilização e duração das operações

Manter as configurações atuais.

| Configuração | Valor |
|---|---:|
| Vagas simultâneas de treinamento | 2 |
| Tempo de mobilização | 24h |
| Tempo de marcha de referência | 60min |
| Ciclo de combate | 30min |
| Período de trégua | 4 dias |
| Limite de unidades na frente (parâmetro atual) | 4 |

As duas vagas de treinamento representam a quantidade de divisões que poderão ser treinadas simultaneamente, e não o limite absoluto de unidades que uma nação poderá possuir.

Os tempos devem ser validados no contexto do jogo persistente, inclusive quando os jogadores estiverem desconectados. A aplicação exata do parâmetro de frente deverá corresponder às regras implementadas no protótipo.

## 5. Logística militar

A indústria nacional deverá produzir recursos virtuais que sustentem a manutenção das divisões. Os estoques e o consumo deverão corresponder às capacidades econômicas definidas nas etapas anteriores.

A unidade temporal da manutenção precisa ser confirmada. Se os valores atualmente configurados representarem consumo de material por ciclo de 30 minutos, haverá 48 ciclos em 24 horas reais.

| Divisão | Manutenção por ciclo (hipótese) | Consumo em 24h (hipótese) |
|---|---:|---:|
| Infantaria | 0,8 | 38,4 |
| Motorizada | 1,3 | 62,4 |
| Mecanizada | 2,2 | 105,6 |
| Blindada | 3,2 | 153,6 |

**Fórmula ilustrativa:** consumo diário = manutenção por ciclo × 48 ciclos.

Um estoque correspondente a 60 ciclos representaria 30 horas de autonomia, desde que a configuração tenha efetivamente esse significado e o consumo seja contabilizado por ciclo de 30 minutos.

A simulação é condicional e não estabelece uma nova regra de consumo. Antes de alterar os valores, será necessário comparar o custo efetivo de manutenção com a produção industrial, o estoque e o uso de recursos no protótipo.

## 6. Hierarquia e visão do mapa

O sistema deverá preservar a proposta de utilizar um único mapa, com diferentes escalas de aproximação de acordo com a função e a patente do jogador.

- **Visão estratégica:** oficiais superiores comandam divisões na escala nacional e provincial.
- **Visão local:** patentes inferiores participam de atividades e controlam os elementos de jogo disponíveis em setores específicos das províncias, conforme suas permissões.

### 6.1. Vagas de comando

| Nível militar | Divisões sob comando |
|---|---:|
| 1º | 0 |
| 2º | 0 |
| 3º | 1 |
| 4º | 3 |
| 5º | 6 |

Os dois primeiros níveis poderão participar de atividades locais sem necessariamente comandar divisões inteiras.

A configuração atual apresenta os níveis de visão 1 / 1 / 2 / 3 / 5 / 99, mas existem cinco níveis de comando. A finalidade do sexto valor, 99, deverá ser confirmada: possivelmente corresponde ao Alto Comando ou a uma permissão administrativa diferenciada. Nenhum novo nível será criado sem essa confirmação.

## 7. Serviços militares

Os serviços militares permitirão que os cidadãos da carreira militar desenvolvam sua experiência dentro do jogo, inclusive em períodos de paz.

| Serviço | XP | Duração | Material | Chance de sucesso | Hospital |
|---|---:|---:|---:|---:|---:|
| Mantimentos | 10 | 20min | 4 | 100% | 0h |
| Manutenção | 18 | 45min | 8 | 100% | 0h |
| Guarda | 30 | 2h | 10 | 100% | 0h |
| Patrulha | 30 | 30min | 8 | 85% | 2h |
| Trincheira | 45 | 45min | 14 | 75% | 4h |
| Resgate | 60 | 1h | 20 | 65% | 6h |

**Limite diário de experiência militar:** 80 XP, conforme a Etapa 3.

Manter os valores de XP, duração, consumo e chance de sucesso, bem como os períodos hospitalares de 2, 4 e 6 horas das atividades correspondentes. A implementação deverá esclarecer em quais resultados ocorre a indisponibilidade hospitalar e confirmar que os limites de XP são respeitados.

A finalidade dessa estrutura é oferecer atividades variadas à carreira militar, sem depender exclusivamente de combates ou exigir a participação de cidadãos que escolheram outras carreiras.

## 8. Nações controladas por bots

A Democracia Gerenciada será a nação controlada pelos jogadores. As demais nações fictícias serão operadas por bots.

Manter inicialmente o valor de agressividade dos bots em **1**, conforme a configuração atual. A escala exata desse parâmetro deverá ser confirmada na implementação.

Durante os testes, avaliar se as nações automatizadas conseguem:

- Desenvolver suas economias.
- Produzir unidades virtuais.
- Realizar pesquisas.
- Estabelecer relações diplomáticas.
- Participar de conflitos equilibrados.
- Respeitar os períodos de trégua.

Os bots deverão representar adversários interessantes, sem possuir recursos ilimitados ou vantagens injustificadas em relação à Democracia Gerenciada.

## 9. Plano de testes militares

**Duração sugerida:** sete dias reais, complementados por simulações aceleradas em um ambiente de testes separado, especialmente para avaliar períodos mais longos e a evolução das nações automatizadas.

| Teste | Objetivo |
|---|---|
| Equilíbrio das divisões | Verificar desempenho e utilidade das diferentes categorias com custos equivalentes |
| Recrutamento | Confirmar a integração com a população e o consumo correto de efetivo |
| Logística | Avaliar produção, estoque e consumo dos recursos virtuais |
| Combates | Identificar duração excessivamente longa ou curta das batalhas do jogo |
| Hierarquia | Verificar permissões, vagas de comando e escalas de visualização |
| Progressão | Avaliar a obtenção de XP militar e a variedade dos serviços |
| Inteligência artificial | Identificar comportamentos desequilibrados dos bots |
| Persistência | Verificar o funcionamento com os jogadores desconectados |

As simulações aceleradas realizadas para validação técnica não alteram as durações oficiais propostas para o jogo.

## 10. Resumo das decisões para validação

| Mecânica | Decisão |
|---|---|
| Atributos e custos das divisões | Manter |
| Efetivo por divisão e mobilidade | Manter |
| Vagas e tempos de treinamento | Manter |
| Mobilização, marcha, ciclo de combate e trégua | Manter |
| Serviços militares e períodos hospitalares | Manter |
| Mão de obra militar | Validar integração; testar a hipótese de capacidade inicial de 1% |
| Logística | Confirmar a interpretação e testar o consumo |
| Hierarquia | Confirmar permissões, vagas de comando e níveis de visão |
| Agressividade dos bots | Manter o valor 1 e testar |
| Demais parâmetros militares existentes | Preservar até que os testes indiquem necessidade de alteração |

## 11. Considerações finais

Não se recomenda uma reformulação do sistema militar neste momento. Os atributos originais das divisões, os tempos de treinamento, as atividades militares, a mobilização e os limites existentes deverão ser preservados inicialmente.

A única nova proposta numérica desta etapa é o coeficiente de 1% para calcular a capacidade inicial de pontos de efetivo militar, que deverá ser validado antes de se tornar definitivo. As estimativas logísticas são condicionais à confirmação da unidade temporal de manutenção.

O objetivo da Etapa 5 é validar o funcionamento do protótipo e modificar apenas as mecânicas que apresentarem problemas reais de balanceamento.

**Próxima etapa:** Testes integrados e ajustes finais.
