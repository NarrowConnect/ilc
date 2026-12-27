# 46 — Plano: preços de venda, custo e habilidades dos funcionários

**Etapa 1 programada em 25/12/2026, com a aprovação do dono:** preços, demanda e oferta (seção 2) e equipe com +60% por 20% do lucro (seção 3). A venda explicada (seção 9) também. **Etapa 2 programada no mesmo dia,** a pedido dele: níveis, treino e habilidades (seção 4). Nas tabelas, "hoje" são os valores de antes da etapa 1. PDF da proposta, como foi aprovada: [`docs/prototipo/Plano_funcionarios_e_precos.pdf`](prototipo/Plano_funcionarios_e_precos.pdf).

Pedido do dono: aumentar os valores de venda, cobrar o funcionário como porcentagem do lucro, aumentar a produção por funcionário e criar habilidades (ao subir de nível, ele inicia sozinho e produz mais). Continua o pedido de 24/12/2026 do [doc 40, seção 10](40_ALPHA_1_0.md).

## 1. O problema em números

Lucro do dono por dia numa empresa nível I, com três visitas ao aplicativo por dia, vendendo só ao Mercado Nacional:

| Empresa | Hoje, sem equipe | Hoje, com 2 | Proposta, sem equipe | Proposta, com 1 | Proposta, com 2 |
| --- | --- | --- | --- | --- | --- |
| Fazenda | Đ30 | Đ13 | Đ91 | Đ107 | Đ117 |
| Moinho | Đ19 | Đ11 | Đ88 | Đ103 | Đ113 |
| Padaria | Đ27 | Đ15 | Đ79 | Đ92 | Đ101 |
| Madeireira | Đ46 | Đ20 | Đ76 | Đ89 | Đ97 |
| Serraria | Đ22 | Đ13 | Đ84 | Đ98 | Đ108 |
| Mineradora | Đ61 | Đ27 | Đ91 | Đ107 | Đ117 |
| Siderúrgica | Đ68 | Đ34 | Đ95 | Đ112 | Đ122 |

- **Hoje, contratar corta o lucro pela metade, em todas as empresas.** O funcionário soma 5% à produção, e a folha leva até 60% do lucro.
- **A empresa rende pouco perto dos jogos.** Uma fazenda dá Đ30 por dia, enquanto as recompensas chegam a Đ300.
- **Subir de nível quase não se paga.** O nível II da fazenda leva 91 dias para devolver o que custou, e o V, mais de dois anos.
- **Madeireira e mineradora não têm para quem vender** sem outro jogador: o Mercado Nacional compra zero de madeira e de minério.

## 2. Preços de venda

O preço de referência vale para todos. O Mercado Nacional continua comprando abaixo dele e vendendo acima (20% nos comuns, 15% nos essenciais, 10% nos estratégicos).

| Produto | Referência hoje | Proposta | Mercado paga hoje | Proposta | País compra por dia hoje | Proposta |
| --- | --- | --- | --- | --- | --- | --- |
| Trigo | Đ0,20 | **Đ0,60** | Đ0,16 | Đ0,48 | 1.000 | 6.000 |
| Farinha | Đ0,50 | **Đ1,70** | Đ0,43 | Đ1,45 | 1.000 | 4.000 |
| Pão | Đ0,40 | **Đ1,30** | Đ0,34 | Đ1,11 | 2.000 | 8.000 |
| Madeira | Đ0,30 | **Đ0,50** | Đ0,24 | Đ0,40 | 0 | 4.000 |
| Tábua | Đ0,80 | **Đ1,70** | Đ0,68 | Đ1,45 | 1.000 | 3.000 |
| Minério | Đ0,40 | **Đ0,60** | Đ0,32 | Đ0,48 | 0 | 4.000 |
| Aço | Đ1,50 | **Đ2,20** | Đ1,35 | Đ1,98 | 800 | 2.500 |

- **Trigo em Đ0,60, a pedido do dono (25/12/2026).** A primeira versão tinha Đ0,50. A farinha foi de Đ1,50 para Đ1,70 e o pão de Đ1,20 para Đ1,30, para o Moinho e a Padaria não perderem a margem.
- O insumo sobe junto. Os preços foram escolhidos para que toda atividade renda entre Đ75 e Đ95 por dia sem equipe, em vez de Đ19 a Đ68.
- A demanda cresce porque produzir mais sem comprador não adianta. Hoje o país inteiro compra 1.000 kg de trigo por dia, e uma única fazenda nível III, sem parar, produz 1.200. A oferta de insumo do Mercado Nacional também sobe: trigo 6.000, farinha 3.000, madeira 4.000 e minério 4.000 por dia.

## 3. Quanto o funcionário produz e quanto custa

**Regra:** a equipe completa produz **+60%** e recebe **20% do lucro**, em qualquer nível. Cada funcionário responde pela sua parte.

| Nível | Vagas | Cada um produz | Cada um recebe |
| --- | --- | --- | --- |
| I · Microempresa | 2 | +30% | 10% do lucro |
| II · Pequena empresa | 4 | +15% | 5% do lucro |
| III · Média empresa | 8 | +7,5% | 2,5% do lucro |
| IV · Grande empresa | 16 | +3,8% | 1,3% do lucro |
| V · Corporação | 32 | +1,9% | 0,6% do lucro |

- Em qualquer nível, um funcionário acrescenta a mesma quantidade: na fazenda, 30 kg de trigo por ciclo.
- Lucro é venda − imposto da venda − insumos. **Sem lucro não há salário**, como já é hoje.
- A produção extra da equipe gasta insumo na mesma medida. Sem isso, moinho e padaria ganhariam muito mais que a fazenda com a mesma equipe.
- **Empresa com várias etapas** (doc 53, etapa 5): a mesma equipe trabalha em todas, e o salário de referência é a soma das etapas prontas.
- Contratar sempre aumenta o ganho do dono: 966 combinações de empresa, nível, equipe e habilidades conferidas, nenhuma com perda.

## 4. Níveis e habilidades do funcionário

O funcionário sobe com **7 dias trabalhados** (dias com pelo menos um ciclo terminado) e um **treino** pago pela empresa ao Tesouro. A cada subida, o dono escolhe uma habilidade.

| Nível | Dias trabalhados | Treino | Habilidades |
| --- | --- | --- | --- |
| Aprendiz | 0 | – | – |
| Oficial | 7 | Đ60 | 1 |
| Especialista | 14 | Đ90 | 2 |
| Mestre | 21 | Đ120 | 3 |

| Habilidade | Cada escolha, no nível I da empresa | Se a equipe inteira escolher uma vez |
| --- | --- | --- |
| **Automático** | Inicia 1 ciclo por dia sozinho | 2 ciclos por dia, em qualquer nível |
| **Produção** | +10% de produção | +20% |
| **Rapidez** | −5% no tempo do ciclo | −10%, até −30% com três escolhas |

- **O salário não sobe com o nível.** Continua sendo a mesma parte do lucro, então ele cresce junto com o que o funcionário faz a empresa ganhar. O custo de evoluir é só o treino.
- O Automático só começa com insumo no depósito e nunca compra nada. Faltou insumo, ele espera e o aplicativo avisa.
- Dispensar perde o nível e as habilidades. Trocar uma habilidade custa o último treino de novo.
- Ao subir a empresa, os treinados continuam, mas o efeito deles se divide pela equipe maior. É o motivo para treinar os novos.

**O que cada escolha rende ao dono por dia, no nível I com 2 funcionários:**

| Escolhas de cada um | Fazenda | Moinho | Padaria | Madeireira | Serraria | Mineradora | Siderúrgica |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Aprendizes | Đ117 | Đ113 | Đ101 | Đ97 | Đ108 | Đ117 | Đ122 |
| Todos com 1 Automático | Đ146 | Đ151 | Đ133 | Đ121 | Đ144 | Đ146 | Đ163 |
| 1 Automático e 1 Produção | Đ164 | Đ170 | Đ149 | Đ137 | Đ162 | Đ164 | Đ183 |
| 1 Automático e 2 Produção | Đ182 | **Đ189** | **Đ166** | Đ152 | **Đ180** | Đ182 | **Đ204** |
| 1 Automático, 1 Produção e 1 Rapidez | **Đ196** | Đ183 | Đ156 | **Đ163** | Đ175 | **Đ196** | Đ198 |
| 1 Automático e 2 Rapidez | Đ176 | Đ165 | Đ141 | Đ146 | Đ158 | Đ176 | Đ178 |
| 3 Produção | Đ160 | Đ155 | Đ139 | Đ134 | Đ148 | Đ160 | Đ168 |
| 3 Rapidez | Đ144 | Đ142 | Đ103 | Đ120 | Đ136 | Đ144 | Đ154 |

O melhor caminho depende da empresa: o primeiro ponto em Automático vale para todas. Depois, Produção rende mais no Moinho e na Padaria. Na Fazenda, na Madeireira e na Mineradora, que têm ciclo de 8 horas, misturar Produção e Rapidez rende mais.

**Dias para cada treino se pagar no nível I**, na ordem Automático, Produção, Produção:

| Treino | Fazenda | Moinho | Padaria | Madeireira | Serraria | Mineradora | Siderúrgica |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1º | 5 | 4 | 4 | 5 | 4 | 5 | 3 |
| 2º | 11 | 11 | 12 | 13 | 11 | 11 | 10 |
| 3º | 15 | 14 | 16 | 18 | 15 | 15 | 13 |

### Como ficou no jogo

| Escolher no treino | Trocar uma habilidade |
| --- | --- |
| ![Treino](assets/empresas/funcionario-treino.png) | ![Troca](assets/empresas/funcionario-troca.png) |

- **Onde:** Empresa → Equipe. Quem pode treinar aparece com a marca **Treinar**; tocar no funcionário abre o nível, as habilidades, os dias que faltam e a escolha. A janela diz o que cada habilidade vale no tamanho atual da empresa.
- **Avisos:** "Para você hoje" mostra quem já pode treinar e a empresa sem insumo. No celular, a falta de insumo avisa **uma vez por espera**, no assunto Obras e produção.
- **Servidor:** regras em `packages/shared/src/staff.ts`; treino, troca e Automático em `packages/core/src/companies.ts` (`trainStaff`, `swapStaffSkill`, `startAutoRuns`). O worker roda o Automático a cada minuto, logo depois de concluir os ciclos. Migration `0050_funcionarios_habilidades`.
- **Configuração:** `cne.staff_level_days`, `cne.staff_training_costs`, `cne.skill_production_pct`, `cne.skill_speed_pct` e `cne.skill_auto_per_day`.

**Decisões tomadas na entrega (o dono pode mudar)**

- O Automático começa sempre que a empresa está parada, tem insumo e ainda tem ciclo do dia: ao terminar um ciclo, quando o insumo chega ou à meia-noite. As contas da tabela acima só consideram o recomeço ao terminar, então o ganho real pode ser um pouco maior.
- Com poucas escolhas numa empresa grande, a parte quebrada vira um ciclo a cada tantos dias. Um Automático entre 4 vagas começa um ciclo a cada 2 dias, em vez de não fazer nada.
- O ciclo que começa sozinho leva o bônus de atividade só se o dono já jogou naquele dia.
- Os dias trabalhados de quem já estava contratado valem. Se a empresa produziu em 7 dias desde a contratação, o treino já está liberado.
- Não há botão para desligar o Automático. Para guardar o insumo, é preciso trocar a habilidade.

## 5. A evolução da empresa

Dia em que a empresa chega a cada nível **usando só o próprio lucro**, sem dinheiro do jogador:

| Empresa | II hoje | II proposta | III hoje | III proposta | IV hoje | IV proposta | V hoje | V proposta |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Fazenda | 74 | 19 | 257 | 55 | 715 | 136 | mais de 1.500 | 293 |
| Moinho | 115 | 19 | 402 | 53 | 1.120 | 131 | mais de 1.500 | 282 |
| Padaria | 81 | 22 | 284 | 60 | 790 | 148 | mais de 1.500 | 320 |
| Madeireira | 49 | 24 | 171 | 66 | 476 | 162 | 1.086 | 350 |
| Serraria | 104 | 19 | 362 | 55 | 1.008 | 137 | mais de 1.500 | 295 |
| Mineradora | 37 | 19 | 129 | 55 | 358 | 136 | 816 | 293 |
| Siderúrgica | 33 | 18 | 116 | 50 | 322 | 122 | 734 | 263 |

Os custos dos níveis e o multiplicador ficam como estão. "Hoje" considera a empresa sem funcionários, que é a melhor escolha com as regras atuais. Quem investe recompensas, vende a outros jogadores ou usa pesquisa e aceleradores chega antes.

## 6. O efeito na economia

Simulador do jogo ([doc 19](19_SIMULADOR_ECONOMIA.md)), refeito em 25/12/2026 com a etapa 1 já programada. As habilidades da seção 4 não entram: os participantes simulados só têm Aprendizes.

| Em 45 dias, 20 participantes e 15 empresas | Hoje | Proposta |
| --- | --- | --- |
| Movimento das empresas por dia, no fim | Đ1.705 | Đ9.231 |
| Impostos recolhidos | Đ3.777 | Đ20.453 |
| Salários pagos | Đ0 | Đ25.749 |
| Dinheiro com cidadãos e empresas, no fim | Đ155.092 | Đ226.265 |
| Fundo do Mercado Nacional, de Đ500 mil | Đ477.819 | Đ379.968 |
| Empresas que chegaram ao nível II | 0 | 4 |
| Falhas no livro de contas | 0 | 0 |

- "Hoje" é a simulação sem contratações. Obrigando todos a contratar com as regras atuais, o dinheiro em circulação termina menor: Đ145.365.
- **O fundo aguenta.** No ritmo do fim da simulação, ele só pediria a primeira ajuda de Đ100 mil à Reserva, que tem Đ8 milhões, por volta do dia 160.
- **Com 90 participantes e 68 empresas**, em 20 dias, o livro também fechou. O fundo gastou cerca de Đ6,9 mil por dia: a primeira ajuda viria por volta do dia 65 e depois a cada 15 dias.
- Nesse tamanho, trigo, madeira e minério **chegam ao limite da demanda**, e as indústrias ficam sem insumo, porque o Mercado Nacional vende menos quando os jogadores produzem mais. Os participantes simulados não negociam entre si; com pessoas, é aí que uma empresa passa a vender para a outra. Acima de 50 empresas, vale rever a demanda.
- O dinheiro em circulação termina 46% maior do que com as regras de hoje. Treino, impostos e níveis novos são as saídas; é o número a acompanhar no painel.

**Já em vigor: o salário vai para o fundo do Mercado Nacional**, em vez do Tesouro. É a população gastando o que ganhou, e é esse fundo que paga as vendas das empresas. O dinheiro circula e nenhum Đ novo nasce.

**Com as habilidades (etapa 2),** a mesma simulação de 45 dias, treinando Automático e depois Produção, movimentou Đ9.580 por dia no fim (+4%), com Đ8.940 em treinos pagos ao Tesouro, 450 ciclos começados sozinhos e nenhuma falha no livro. O fundo terminou em Đ370.742. O ganho é pequeno porque os participantes simulados voltam a cada 8 horas em ponto; quem abre o aplicativo em horários irregulares ganha mais. Com 90 participantes, a demanda já está no limite, e o movimento quase não muda (Đ14.090 contra Đ14.484).

**O que vigiar**

- O fundo paga mais por dia. Painel e Reserva do Banco Central já existem para isso; o limite de demanda por produto é a trava.
- A inflação daria um salto falso no dia da troca. Por isso a cesta recomeça a contagem com os preços novos.
- Obras que pedem tábua e aço ficam mais caras para quem compra de outros jogadores: a obra de nível III pede 200 tábuas e 40 kg de aço, cerca de Đ220 hoje e Đ428 na proposta.
- O limite proposto de 25% da demanda por jogador ([doc 40](40_ALPHA_1_0.md), seção 8) prenderia uma empresa de nível III com equipe treinada. Se for adotado, deve valer só enquanto houver outro vendedor no dia.

## 7. Como fazer

| Etapa | O que entra | Por quê nesta ordem |
| --- | --- | --- |
| 1 (**programada**) | Preços, demanda e oferta novos, folha de 20%, equipe de +60%, salário para o fundo, cesta da inflação recomeçada | Corrige o prejuízo de contratar |
| 2 (**programada**) | Níveis do funcionário, dias trabalhados, treino, Automático, Produção e Rapidez, com aviso de insumo | Precisa de dados novos no banco |
| 3 (**feita**) | Rodar o simulador com as habilidades | Resultado na seção 6 |

- Todos os números entram em Configuração. Nenhum fica fixo no código.
- Funcionários já contratados continuam, como Aprendizes, com os dias trabalhados contados desde a contratação.

### Como a etapa 1 entra num jogo em andamento

`applyPricePlan` (`packages/core/src/alpha.ts`) roda quando a API ou o worker sobem e vale **uma vez por banco**, com tudo na auditoria:

1. **Grava os valores novos** de preços, demanda, oferta, folha e equipe. O que o admin mudar depois fica. `cne.staff_bonus_pct` sai e `cne.team_bonus_pct` entra.
2. **Marca a hora da troca** em `market.prices_since`. Negociações, referências e cestas de inflação anteriores deixam de contar: elas puxariam os preços novos para baixo e criariam uma inflação falsa.
3. **Cancela as ordens abertas fora da faixa nova** e devolve o produto ao estoque e o dinheiro ao caixa livre. Sem isso, um trigo deixado à venda por Đ0,20 seria comprado na hora por um terço do valor.

O que muda para quem já joga:

- O estoque guardado passa a valer o preço novo.
- Quem já tem funcionários continua com eles, agora com 60% somados pela equipe completa. O ciclo em andamento termina com a quantidade que já tinha.
- A indústria com equipe **gasta mais insumo na mesma proporção** em que produz mais.

**Decisões tomadas na entrega (o dono pode mudar)**

- A folha é sobre o **lucro novo do dia**: quanto a margem acumulada passou do maior valor que já teve. Quem contrata tarde não paga pelo lucro antigo, e insumo comprado ontem é descontado da venda de hoje.
- Com parte das vagas ocupadas, a equipe produz e recebe só essa parte: com 1 de 2 funcionários, +30% por 10% do lucro.
- O teto continua sendo o salário de referência de cada um.

## 8. Decisões do dono

| Decisão | Recomendação |
| --- | --- |
| Preços e demanda da seção 2 | **Aprovado em 25/12/2026** |
| Equipe completa: +60% de produção por 20% do lucro | **Aprovado em 25/12/2026** |
| Níveis a cada 7 dias trabalhados e treino de Đ60, Đ90 e Đ120 | **Aprovado em 25/12/2026** |
| Automático, Produção e Rapidez com os valores da seção 4 | **Aprovado em 25/12/2026** |
| Trocar a habilidade pagando o último treino de novo | **Aprovado em 25/12/2026** |
| Salário para o fundo do Mercado Nacional | Entrou com a etapa 1 |
| Quando começar a etapa 2 | Começou em 25/12/2026, a pedido do dono |

## 9. A venda explicada, para validar

Pedido do dono (25/12/2026): retorno depois de vender, explicado na primeira venda após a atualização, que se possa consultar na parte de venda, em linguagem mais intuitiva e com uma experiência mais agradável. **Já programado.** As contas da tela seguem os preços do servidor. Detalhe técnico no [doc 14, seção 12](14_EMPRESAS_E_MERCADO.md).

| Antes de vender | Depois de vender |
| --- | --- |
| ![Aba Mercado](assets/empresas/venda-aba.png) | ![Recibo da venda](assets/empresas/venda-recibo.png) |

| Para validar | Concordo | Mudar |
| --- | --- | --- |
| O botão já diz quanto entra no caixa, e o campo sugere vender tudo | ☐ | ☐ |
| O recibo conta o dinheiro e mostra quanto ficou, quanto foi imposto e quanto custa repor o insumo | ☐ | ☐ |
| Na primeira venda depois da atualização, "Por que recebi esse valor?" vem aberto | ☐ | ☐ |
| Depois, a explicação vem fechada, e cada venda da lista reabre o próprio recibo | ☐ | ☐ |
| Confete só na primeira venda, na maior venda e nos marcos (Đ100, Đ500, Đ1 mil…) | ☐ | ☐ |
| Marcos não pagam nada: são só reconhecimento | ☐ | ☐ |
| O recibo termina com o próximo passo: produzir de novo ou comprar insumo | ☐ | ☐ |

**Sobre "viciante":** o que chama a pessoa de volta é ver o progresso e saber o que fazer agora. Ficaram de fora a pressa falsa, a perda por não entrar e o sorteio, como já decidido no [doc 34, seção 5](34_PLANO_FIDELIZACAO.md).

## 10. De onde saem as contas

`pnpm --filter @nd/sim exec tsx src/plano-funcionarios.ts` recalcula tudo com as funções de preço e produção do jogo e grava em [`docs/assets/funcionarios/`](assets/funcionarios/contas.md).

- Três visitas por dia, perto de 7h, 13h e 20h, com até 90 minutos de variação.
- Compra e venda só no Mercado Nacional, o pior preço possível. Sem o bônus de 20% do turno ativo, sem pesquisa e sem habilidades de carreira, que somam por cima.
- "Lucro do dono" é antes do imposto de 10% sobre o lucro (ILE). Os prazos das seções 4 e 5 já descontam o ILE.
