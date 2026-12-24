# NAÇÃO DIGITAL — Testes integrados e ajustes finais

**Etapa 6 — Validação integrada do protótipo**  
**Data:** 23/12/2026  
**Versão proposta:** Nação Digital — Alpha 1.0  
**Status:** planejamento de testes; execução e resultados pendentes.

## 1. Objetivo

Verificar o funcionamento integrado dos sistemas da Nação Digital após as cinco etapas anteriores de rebalanceamento, identificando problemas de implementação, desequilíbrios econômicos, dificuldades de progressão e pontos de melhoria da experiência dos jogadores.

Durante esta fase, a prioridade será validar as funcionalidades existentes, corrigir problemas observados e preservar as mecânicas que funcionam satisfatoriamente. Não se recomenda acrescentar novas funcionalidades antes de concluir a avaliação do protótipo.

## 2. Organização dos testadores

Recomenda-se um grupo inicial de seis a dez jogadores, distribuídos entre diferentes perfis. Caso o grupo seja menor, os perfis poderão ser cobertos de forma alternada no ambiente de teste.

| Perfil | Objetivo de observação |
|---|---|
| Cidadão comum | Avaliar a renda, os quizzes, os minigames, as propriedades e a progressão sem carreira obrigatória. |
| Empresário | Avaliar a abertura de empresas, a produção, os estoques, a contratação, as vendas e a lucratividade. |
| Trabalhador | Avaliar as tarefas profissionais, os salários, o XP e os requisitos de promoção. |
| Cientista | Avaliar as atividades científicas, a geração de PP, a participação em pesquisas e os aceleradores. |
| Militar | Avaliar o treinamento, a gestão de efetivo, a manutenção, os serviços e os combates virtuais. |
| Administrador público | Avaliar os orçamentos, os impostos, a gestão institucional e o acompanhamento dos indicadores nacionais. |

O cidadão que optar por não ingressar em nenhuma carreira deverá permanecer apto a participar e progredir no jogo. A participação em uma carreira, em quizzes ou em atividades militares não será obrigatória.

## 3. Cronograma de testes integrados

**Duração inicial sugerida: sete dias reais.**

| Dia | Prioridade de validação |
|---|---|
| 1º | Cadastro, recompensas, quizzes e primeiras construções. |
| 2º | Abertura de empresas, empregos e produção. |
| 3º | Mercado, oferta e demanda dos NPCs. |
| 4º | Pesquisas, aceleradores e crescimento populacional. |
| 5º | Treinamento militar, logística e combates virtuais. |
| 6º | Integração entre todos os sistemas. |
| 7º | Coleta de opiniões e avaliação dos resultados. |

A prioridade de cada dia não impede a execução das atividades dos dias anteriores. O mundo virtual permanecerá em funcionamento, permitindo avaliar a interação entre todos os sistemas ao longo do período.

## 4. Áreas de observação

| Sistema | Pergunta orientadora |
|---|---|
| Economia | O dinheiro é conquistado e gasto em um ritmo satisfatório? |
| Empresas | As empresas conseguem produzir, vender, remunerar funcionários e obter lucro? |
| Carreiras | A progressão é interessante e acessível? |
| Pesquisas | A contribuição dos cientistas realmente acelera o desenvolvimento tecnológico? |
| Sistema militar | As divisões, os custos e os tempos estão equilibrados? |
| Experiência do jogador | Os jogadores sentem vontade de retornar ao aplicativo? |

### 4.1. Documentos de referência

A configuração da versão de teste deverá considerar os cinco documentos anteriores de rebalanceamento:

1. Etapa 1 — Economia, recompensas e empresas.
2. Etapa 2 — Mercado, impostos e população.
3. Etapa 3 — Carreiras, XP e promoções.
4. Etapa 4 — Pesquisas e aceleradores.
5. Etapa 5 — Sistema militar e combates.

Os valores propostos nesses documentos são parâmetros iniciais para validação, não resultados já comprovados. Os parâmetros cuja interpretação técnica ainda estiver pendente deverão ser confirmados antes da implementação correspondente.

## 5. Checklist de aprovação do protótipo

Marcar cada item somente após sua validação. Os itens abaixo começam pendentes; não representam testes já executados.

- [ ] Teto diário de recompensas respeitado.
- [ ] Cadeias produtivas funcionando sem prejuízos inevitáveis provocados pela configuração.
- [ ] Transações sem duplicação de dinheiro ou produtos.
- [ ] NPCs complementando o mercado sem substituir indevidamente os jogadores.
- [ ] XP e promoções respeitando seus requisitos.
- [ ] Pesquisas respeitando os limites de PP e tempo.
- [ ] Aceleradores limitados a cinco parcelas por projeto.
- [ ] Recrutamento integrado à mão de obra disponível.
- [ ] Combates e tréguas virtuais funcionando corretamente.
- [ ] Progressão acessível ao cidadão comum.
- [ ] Ausência de penalidades por inatividade ou opiniões pessoais.
- [ ] Dados e progresso preservados após desconexão.

As verificações de conformidade e moderação deverão restringir-se às regras e atividades do próprio jogo, respeitando as garantias de defesa, privacidade e recurso definidas no projeto.

## 6. Testes de longo prazo

Como sete dias reais não serão suficientes para observar a totalidade das mecânicas de longo prazo, recomenda-se a realização de simulações aceleradas em um ambiente de testes separado da progressão normal dos jogadores.

| Sistema | Período real equivalente a simular |
|---|---:|
| Copa Nacional | 16 dias |
| Fechamento tributário | 30 dias |
| Tempo mínimo de progressão profissional máxima | 54 dias |
| Desenvolvimento populacional | 120 dias |
| Economia de longo prazo | 365 dias |

Essas simulações deverão avaliar as configurações e suas interações ao longo do tempo, sem alterar o calendário oficial do jogo, os saldos, os progressos ou os prazos do ambiente normal de utilização.

## 7. Avaliação dos jogadores

Ao final do período inicial de testes, solicitar que cada participante responda às seguintes perguntas:

1. Você se divertiu durante o teste?
2. Considerou a progressão muito rápida, equilibrada ou muito lenta?
3. Qual atividade mais despertou seu interesse?
4. Qual mecânica pareceu cansativa, confusa ou desnecessária?
5. Você continuaria jogando a Nação Digital?

As respostas deverão orientar os ajustes de jogabilidade e complementar os resultados técnicos. A opinião dos jogadores sobre a experiência do jogo não deverá interferir em sua pontuação cívica ou fiscal.

## 8. Próximas fases do projeto

| Fase | Situação |
|---|---|
| Planejamento do rebalanceamento inicial | Concluído, com parâmetros sujeitos a validação |
| Testes fechados — Alpha | Próxima fase |
| Correção de bugs e balanceamento | Prevista após a coleta dos resultados |
| Beta com mais cidadãos | Fase futura |
| Lançamento oficial | Fase futura, condicionada à validação do protótipo |

## 9. Considerações finais

Recomenda-se denominar a próxima versão de **Nação Digital — Alpha 1.0**.

O encerramento das seis etapas de planejamento não significa que o jogo já foi testado ou aprovado para lançamento. A Alpha deverá demonstrar se o conjunto de mecânicas proporciona uma experiência interessante e equilibrada, sem comprometer a liberdade de escolha dos jogadores.

Após os testes, os resultados técnicos e as opiniões dos participantes orientarão a correção de problemas, os ajustes numéricos e as decisões sobre a próxima fase do desenvolvimento.
