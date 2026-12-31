# 40 — Alpha 1.0: valores das etapas, questionário e checklist

Versão de teste **Nação Digital — Alpha 1.0**. Este documento reúne o que os seis documentos de rebalanceamento de 23/12/2026 pediram, o que ficou no aplicativo e o que ainda espera teste com pessoas. Os originais estão em [`docs/referencias/alpha/`](referencias/alpha/).

## 1. Como os valores ficam fixos

- Todo valor das etapas está no catálogo `packages/shared/src/settings.ts` como `aprovado`. A lista das 81 chaves é `ALPHA_KEYS` (`packages/shared/src/alpha.ts`).
- Na **primeira vez** que o servidor novo sobe, `applyAlphaConfig` grava esses valores por cima do que houver no banco, com antes e depois na auditoria. Isso acontece uma vez só. Depois, a administração volta a poder mudar tudo em Configuração.
- O dia dessa primeira subida é o começo do primeiro período fiscal.
- **Mais → Alpha 1.0 → Valores** lista o que alguém mudou depois. Assim dá para saber se um teste usou os valores planejados.

## 2. O que mudou no jogo

### Etapa 1: recompensas e empresas

- Teto de **Đ300 por dia** para todas as recompensas repetidas juntas. Antes o Quiz Diário ficava fora. Vendas, salários e prêmios especiais não contam.
- Mini jogo Đ20, 5 pagos por dia. Quiz Diário Đ10 por acerto, até Đ50, 1 pago. **Missão profissional Đ100**, 1 paga por dia.
- Folha das empresas: **20% do lucro novo do dia** com a equipe completa (era até 60% da margem; mudou em 25/12/2026 com os preços, [doc 46](46_PLANO_FUNCIONARIOS_E_PRECOS.md)). Sem lucro não há folha, e ninguém é suspenso por falta de caixa.
- Contratos (Đ40) ainda não existem no jogo: o limite está reservado.

### Etapa 2: mercado, impostos e população

- Ordens entre jogadores aceitas só na faixa da categoria: comum ±30%, essencial ±20%, estratégico ±15%. Até 10 ordens abertas por jogador.
- A referência vem das últimas 20 negociações válidas e anda no máximo 5% por dia real. Duas empresas contam no máximo 3 negociações por dia entre si, para não combinarem preço.
- O Mercado Nacional compra abaixo e vende acima da referência (20%, 15% e 10%) e usa um **fundo próprio**. Com o fundo vazio, ele não compra.
- **ILE, IPI e IR a cada 30 dias reais.** O ILE do dia é só uma provisão, reservada no caixa. O IR é progressivo e vale para missões, contratos e pesquisa.
- População de 100.000, com 2% a mais no fim de cada ano virtual (4 dias reais).
- Banco Central: emissão de Đ10 milhões dividida em 80% Reserva, 15% Tesouro e 5% fundo do Mercado Nacional.

### Etapa 3: carreiras

- Quem cumpre todos os requisitos e não acha vaga **entra na fila**, por ordem, sem perder XP nem a aprovação no exame. A vaga que abre é preenchida sozinha.
- A leitura da Biblioteca tem tempo mínimo antes de concluir. O XP de projeto também tem teto diário.

### Etapa 4: pesquisa

- Cada vaga produz só para a pesquisa ligada a ela: básica 4 PP/h, laboratório 8, universidade 12.
- Complexidade I a V: 100, 300, 600, 1.200 e 2.400 PP; 12, 24, 48, 96 e 168 horas.
- A administração pode **suspender** (guarda PP e tempo e libera a vaga), **retomar** e **cancelar**. O cancelamento devolve só a parte do custo ainda não consumida.

### Etapa 5: militar

- Os números das divisões não mudaram.
- O efetivo da DG vem da população: 100.000 × 60% × 1% = **600 pontos**. Divisões prontas e em treinamento ocupam essa capacidade.

## 3. Questionário dos jogadores

> **Encerrado em 29/12/2026.** A [pesquisa por aba](60_PESQUISA_POR_ABA.md) entrou no lugar. As respostas continuam em Mais → Alpha 1.0 → Respostas; os parâmetros abaixo não existem mais.

- As 8 perguntas do documento, com o texto original. Escolhas e nota são obrigatórias; os textos podem ficar em branco.
- O convite aparece no Início a cada **dois dias de uso**: dias em que a pessoa abriu o aplicativo, não dias do calendário. "Agora não" esconde o convite até o dia seguinte.
- Responder não dá nem tira Đ, XP ou pontuação cívica e fiscal.
- A administração lê em **Mais → Alpha 1.0 → Respostas**, sem o nome de quem respondeu. O banco guarda a conta só para controlar o intervalo.
- Ligar, desligar e mudar o intervalo: `survey.enabled` e `survey.every_days`, em Configuração.

## 4. Checklist de validação

O checklist que vale é o de **Mais → Alpha 1.0 → Checklist**, com responsável, data, versão e observações. Ele começa em **0 de 12**. A tabela mostra o que os testes automáticos já provam e o que só a equipe pode confirmar.

| Item | Provado por teste automático | Falta a equipe confirmar |
| --- | --- | --- |
| Teto diário de recompensas | Soma de todas as fontes e pedidos simultâneos param em Đ300 | Uso normal durante os 7 dias |
| Cadeias sem prejuízo inevitável | Toda receita dá lucro comprando e vendendo só ao Mercado Nacional | Se o lucro parece justo |
| Transações sem duplicação | Repetição e simultaneidade; o livro de contas fecha todo dia simulado | Queda de internet no celular |
| NPCs sem substituir jogadores | Preço pior que o dos jogadores; oferta recua com a produção deles | Se os jogadores negociam entre si |
| XP e promoções | Requisitos, tetos, fila e vagas | Ritmo da progressão |
| Pesquisas: PP e tempo | Vagas, prazos, tetos, suspender, retomar e cancelar | Ritmo com cientistas de verdade |
| Cinco parcelas por projeto | Limite em obra, produção e pesquisa | — |
| Recrutamento e mão de obra | Reserva igual à capacidade menos o ocupado; sem gente não treina | Uso em guerra real |
| Combates e tréguas | Motor de guerra, milhares de ciclos | Equilíbrio entre divisões |
| Progressão do cidadão comum | Recompensas não exigem carreira | Precisa de jogadores sem carreira |
| Sem penalidade por inatividade ou opinião | Questionário não mexe em nada | Voltar depois de dias fora |
| Dados preservados após desconexão | Estado fica no servidor | Precisa de celulares de verdade |

## 5. Simulações de longo prazo

Rodadas em banco separado, com `pnpm sim`. Arquivos em [`docs/assets/simulacao/alpha/`](assets/simulacao/alpha/).

| Dias | Participantes | Empresas ativas | População | Circulando | Impostos | Tesouro | Reserva | Fundo NPC | Tecnologias | Falhas |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 16 | 30 | 20 | 106.120 | Đ82.176 | Đ832 | Đ1.310.662 | Đ8.000.000 | Đ492.661 | 5 | 0 |
| 30 | 30 | 20 | 114.868 | Đ141.353 | Đ1.482 | Đ1.200.776 | Đ8.000.000 | Đ486.770 | 7 | 0 |
| 54 | 30 | 20 | 129.360 | Đ240.916 | Đ3.787 | Đ968.681 | Đ8.000.000 | Đ476.302 | 9 | 0 |
| 120 | 20 | 15 | 177.584 | Đ395.337 | Đ10.465 | Đ481.814 | Đ8.000.000 | Đ438.647 | 16 | 0 |
| 365 | 12 | 9 | 606.199 | Đ708.417 | Đ29.195 | Đ391.375 | Đ6.500.000 | Đ319.406 | 32 | 0 |

**O que elas mostram**

- O livro de contas fechou em todos os dias, sem conta negativa e sem Đ fora do Banco Central.
- **O dinheiro entra bem mais rápido do que sai.** Em 120 dias com 20 participantes, os impostos recolheram cerca de Đ10 mil, e o dinheiro em circulação passou de Đ395 mil. Para 6 a 10 testadores isso não é problema. Antes de abrir para muita gente, vale criar mais gastos ou reduzir recompensas.
- **Contratar rendia pouco** (corrigido em 25/12/2026, [doc 46](46_PLANO_FUNCIONARIOS_E_PRECOS.md)). Um funcionário somava 5% à produção e podia custar até 60% da margem. Poucos participantes contrataram.

- **A Reserva funcionou e é finita.** Em 365 dias com 12 participantes ela socorreu o Tesouro três vezes (Đ1,5 milhão). O simulador também distribui Đ30 mil aos ministérios a cada 5 dias, e isso pesa mais do que as recompensas.
- **A população passa de 600 mil em um ano real**, porque são 91 anos virtuais a 2%. A demanda do Mercado Nacional e o efetivo militar crescem junto. Se for demais, reduza `pop.growth_bps_per_year`.

**O que elas não mostram:** os participantes simulados negociam só com o Mercado Nacional. Por isso a referência não anda e a inflação fica em zero. O preço entre jogadores só pode ser avaliado com pessoas. A Copa, as carreiras e a guerra também não são jogadas pelo simulador: são cobertas pelos testes automáticos.

**Bairro vivo (27/12/2026):** a etapa 2 do bairro mexe na produção das empresas e nasce desligada. Os recursos do dia (doc 14, seção 17) entram já no deploy. A simulação está no [doc 53](53_ETAPAS_DO_BAIRRO.md). A etapa 3 (polícia e bombeiros) não paga Đ por ocorrência e só aparece com o bairro aberto. A etapa 4 (pesquisas no mapa e aviões) é só visual e vale desde o deploy. A etapa 5 (empresa que cresce) muda a renda das empresas e já nasce aberta: anote a data do deploy. A etapa 6 (porto e trem) nasce desligada: anote a data em que o comércio abrir. A etapa 7 (aeroporto e níveis) usa o mesmo comércio e só aparece quando as obras ficarem prontas. A etapa 8 (móveis, máquinas e pão especial) muda a renda das empresas e vale desde o deploy: anote a data. Anote aqui a data em que o dono abrir o bairro, para separar o antes e o depois na avaliação.

## 6. Respostas às dúvidas técnicas dos documentos

| Dúvida | Resposta |
| --- | --- |
| Manutenção das divisões | É material por ciclo de 30 minutos: 48 ciclos por dia |
| Sexto valor de visão (99) | São civil + 5 patentes. 99 é a patente mais alta, que vê o mapa todo |
| Hospital | Só quando um serviço de risco falha. Fecha os serviços por algumas horas; não tira Đ nem XP |
| Agressividade dos bots | 0 desliga, 1 é o normal, até 10. Multiplica a chance de declarar guerra |
| Três indicações com mínimo de 20 PP | Os maiores contribuintes de cada pesquisa são indicados ao mérito (SRMC); a administração decide |
| Habilidades em três níveis | Os percentuais se somam: 5% + 5% + 10% = 20% |

## 7. Decisões tomadas na entrega (o dono pode mudar)

- Pesquisa e Quiz Diário contam no teto de Đ300. Os Infiltrados ficam fora, com limites próprios ainda em zero.
- Só partidas que pagaram contam nas 5 do dia.
- A missão de análise do cientista dá só XP, porque a própria análise já paga Đ.
- A folha também não passa do salário de referência da equipe.
- A Reserva repõe o Tesouro abaixo de Đ200 mil (libera Đ500 mil) e o fundo do Mercado abaixo de Đ50 mil (libera Đ100 mil), uma vez por dia. Os documentos não traziam esses números: `bcd.release_rules` segue `ilustrativo`.
- Empresa que encerra paga na hora o ILE do período aberto.

## 8. Pendente

- **Exames com dificuldade crescente por patente** (Etapa 3): 288 perguntas escritas em 24/12/2026, na seção 11. Esperam a aprovação do dono.
- **12 ramos de pesquisa** (Etapa 4): 9 civis e 3 militares, como pediu o dono. Proposta na seção 12, à espera de aprovação.
- **Contratos** pagos (Etapa 1).
- Os 7 dias de teste com 6 a 10 pessoas (Etapa 6).
- **Funcionários que valham a pena**: pedido do dono em 24/12/2026, na seção 10.
- **Mercado Nacional**: três ajustes propostos em 24/12/2026, sem resposta do dono: melhor oferta de jogador primeiro, limite de 25% da cota diária por jogador e participação do NPC por produto no painel.
- Novidades do Mundo e do Conflito (presença diária, terreno personalizado, temporadas): a Etapa 6 recomenda esperar o fim da avaliação.

## 9. Para publicar

`ilc-api` (aplica a migration `0048` e grava os valores), depois `ilc-worker`, `ilc-salas` e `ilc`. Não precisa de APK novo. **Atenção:** os valores mudados à mão na Configuração de produção serão trocados uma vez pelos dos documentos. Se quiser guardar os atuais, use antes **Configuração → Exportar**.

## 10. Próxima etapa: funcionários que valham a pena

**O plano completo, com valores e contas, está no [doc 46](46_PLANO_FUNCIONARIOS_E_PRECOS.md) (25/12/2026) e substitui as sugestões abaixo.** Tudo já foi programado: folha, produção, níveis e habilidades. Pedido do dono em 24/12/2026, a partir do achado da seção 5.

**O problema na época:** cada funcionário soma 5% à produção (`cne.staff_bonus_pct`), e a equipe pode levar até 60% da margem (`payroll.margin_pct`), até o salário de referência. Com poucos funcionários, a empresa perde ao contratar.

**O que o dono pediu**

1. **Folha menor:** reduzir a parte da margem que vai para os funcionários, porque o que a empresa recebe já é pouco.
2. **Mais vantagem em contratar:** bônus por funcionário e funções que só quem tem equipe usa.
3. **Bônus por tempo de serviço:** depois de um tempo, talvez uma semana, o dono da empresa escolhe um para o funcionário:
   - **Produção:** aumenta a quantidade produzida;
   - **Automático:** a produção começa sozinha;
   - **Rapidez:** diminui o tempo de produção.

**Sugestões para discutir (não aprovadas)**

- Folha de até 30% da margem. O valor sai do simulador, com a meta de que contratar sempre deixe a empresa com mais lucro do que antes.
- Uma escolha a cada 7 dias reais de serviço, até três por funcionário. Dispensar perde os bônus dele.
- O automático só recomeça com insumo no depósito e espaço livre, e para quando faltar. Ele nunca compra insumo sozinho.
- Teto para a soma dos bônus de rapidez e de produção da empresa, porque o nível V tem 32 vagas.
- Todos os números em Configuração.

**A decidir pelo dono**

- O novo percentual da folha (hoje 60%, valor da Etapa 1).
- Se o bônus é escolhido uma vez ou de novo a cada semana.
- Se dá para trocar o bônus depois de escolhido.
- Se entra durante a Alpha ou depois dos 7 dias de teste. Recomendação: depois, para comparar com o resultado do teste.

## 11. Exames por cargo: perguntas à espera de validação

**Nada mudou no jogo.** Em 24/12/2026 o dono pediu as perguntas de acordo com o cargo, para validar.

- São 288: 12 para cada um dos 4 exames de promoção das 6 carreiras, com o nível de conhecimento da Etapa 3 e ligadas ao trabalho do cargo que o exame abre.
- As 75 perguntas atuais do banco inicial continuam na admissão e no Quiz Profissional.
- O arquivo com as respostas foi entregue ao dono pela conversa. Ele fica **fora do repositório até a aprovação**, porque o repositório é público.

**Depois da aprovação:** guardar a patente de cada pergunta (`career_questions`), sortear o exame pelo cargo, mostrar a patente em Conteúdo das carreiras e criar material de estudo na Biblioteca para cada nível. A Etapa 3 exige que o jogador tenha acesso antes ao que a prova cobra, e hoje há só 2 textos por carreira.

## 12. Proposta: 12 ramos de pesquisa, 9 civis e 3 militares

**Só proposta, nada feito no código.** O dono definiu a divisão em 24/12/2026: 9 civis e 3 militares. Hoje são 9 áreas e 37 tecnologias. A proposta chega a **48, com 4 por ramo**.

| Ramo | Tipo | O que já existe | O que falta criar |
| --- | --- | --- | --- |
| Indústria | Civil | 4 tecnologias | – |
| Agricultura | Civil | Mecanização, Irrigação e Agricultura de precisão | Armazenagem de grãos |
| Saúde | Civil | 4 tecnologias | – |
| Educação | Civil | 4 tecnologias | – |
| Infraestrutura | Civil | 4 tecnologias | – |
| Energia | Civil | 4 tecnologias | – |
| Computação | Civil | 4 tecnologias | – |
| Meio ambiente | Civil | Manejo florestal (vem de Agricultura) | Reciclagem, Proteção dos rios, Recuperação de áreas |
| Ciência espacial | Civil | 4 tecnologias | – |
| Exército | Militar | Doutrina de defesa, Logística de defesa e Ciberdefesa | Engenharia de campanha |
| Marinha | Militar | Comunicações seguras | Construção naval, Patrulha costeira, Frota oceânica |
| Força Aérea | Militar | Inteligência estratégica | Transporte aéreo, Vigilância aérea, Aviação avançada |

**Realização em três passos**

1. **Reorganizar:** a área Defesa vira os três ramos militares e Agricultura e Meio Ambiente se separa em dois. As tecnologias só mudam de ramo: ficam o progresso, os custos e os pré-requisitos.
2. **Criar as 11 tecnologias novas**, sempre abstratas, sem dados de armamento real. Pré-requisitos entre civis e militares: Construção naval pede Metalurgia avançada; Transporte aéreo pede Automação industrial.
3. **Dar efeito aos ramos militares no Conflito.** Hoje as 5 tecnologias de defesa não mudam nada na guerra, que só tem divisões terrestres. Efeitos pequenos: Exército gasta menos material, Marinha protege o suprimento no litoral, Força Aérea enxerga mais longe no mapa.

**Regras que continuam:** pesquisa militar é reservada à administração, não recebe aceleradores e não vai a voto popular.

**A decidir pelo dono:** se a distribuição acima está certa e quando fazer. Recomendação: passo 1 já, passos 2 e 3 depois dos 7 dias de teste.
