# Defesa: sistema militar e combate (guia de design)

Resumo do guia [`referencias/Nacao_Digital_Sistema_Militar_e_Combate.pdf`](referencias/Nacao_Digital_Sistema_Militar_e_Combate.pdf), de dezembro de 2026. O guia é a referência da **Fase 7** do roadmap.

Os números do guia são parâmetros provisórios para teste e ficam todos em `settings`. Tudo o que ele descreve é virtual; nenhum cidadão real é obrigado a nada, e a carreira militar é opcional.

> **1ª fatia implementada em 22/12/2026.** O que existe, os valores e as decisões estão no [doc 33](33_CONFLITO.md), que vale mais que este guia onde houver diferença.

## Decisões de implementação (17/12/2026)

| Pergunta | Decisão |
|---|---|
| Onde fica o mapa de guerra? | Num **mapa estratégico de províncias, separado do Mundo 3D**, aberto a partir do Ministério da Defesa. O Mundo 3D continua sendo a cidade e a capital. |
| Como é esse mapa? | **Em 3D**, no estilo dos jogos de grande estratégia: um mapa-múndi com relevo, províncias, fronteiras e cores por nação. As peças do conflito também são **3D** (divisões, fortificações, bases, portos, setas de ordens e marcadores de batalha). A arte e o mapa são originais, sem copiar a aparência ou os elementos de nenhum jogo existente. |
| Quando entram aceleradores e construções com duração? | Na **Fase 5**, junto com os mini jogos. Os mini jogos pagam aceleradores além de Đ. |
| Quando sai o protótipo de combate? | Na **ordem do roadmap**, depois da economia (Fase 5) e da pesquisa (Fase 6). |

## Direções aprovadas

| Direção | Como vira sistema |
|---|---|
| Mundo persistente cooperativo | Todos os jogadores são da Democracia Gerenciada (DG). As outras nações são bots. |
| Combate híbrido (Modelo C) | O comandante dá ordens que continuam valendo offline. Um job no servidor resolve os combates em ciclos programados. |
| Divisões (Modelo C) | Modelos padronizados com personalização limitada. |
| Tempo real e aceleradores | Tudo tem duração. Itens de tempo são ganhos em atividades voluntárias. |
| Demografia e efetivo | A população virtual evolui. A mão de obra e a reserva limitam o tamanho do exército. |

**Princípio de design:** a espera deve gerar planejamento, não obrigação. Ninguém precisa ficar online por horas ou acordar de madrugada para defender território.

## 1. Tempo de execução

As durações abaixo são sugestões iniciais.

| Atividade | Duração |
|---|---|
| Recursos básicos | 5 a 30 min |
| Equipamentos | 30 min a 3 h |
| Movimentar divisões | 15 min a 2 h |
| Pequenos combates | 30 min a 2 h |
| Grandes batalhas | 3 a 12 h |
| Formar divisões | 6 a 24 h |
| Fortificações | 6 a 12 h |
| Indústrias | 12 a 48 h |
| Grandes obras | 1 a 3 dias |
| Pesquisas avançadas | 2 a 7 dias |
| Guerras | Dias ou semanas |

Tecnicamente, cada atividade é uma **tarefa persistente**. Ela guarda início, fim previsto e estado. Um job conclui as tarefas vencidas. O cliente só exibe o progresso.

## 2. Aceleradores

Os aceleradores são itens que reduzem o tempo restante de uma tarefa elegível. Existem em 5, 15 e 30 minutos, 1 hora e 3 horas.

- **Categorias:** construção, produção, pesquisa e universal. O universal é mais raro e serve nas três outras.
- **Como se ganham:**

  | Atividade | Acelerador |
  |---|---|
  | Missões diárias | 5–15 min |
  | Quizzes | 5–30 min |
  | Missões profissionais | 15–30 min |
  | Desafios semanais | 30–60 min |
  | Eventos | 1–3 h |

- **Regras:**
  - os aceleradores não são Democratas, nem Pontos de Mérito Cívico, nem Pontos de Pesquisa;
  - não são vendidos por dinheiro real;
  - têm limites de obtenção;
  - **não aceleram combates**.

Exemplo: uma indústria com 8 h restantes recebe aceleradores de 15, 30 e 60 min e fica com 6 h 15 min.

**Ligação com o que já existe:** o motor de recompensas da Fase 2 (`grantReward`, sessões validadas no servidor) pode entregar aceleradores além de Đ. Para isso, os aceleradores entram num **inventário de itens** próprio, append-only e auditado como o ledger, mas separado dele.

## 3. Divisões

O protótipo começa com quatro divisões terrestres:

| Divisão | Ataque | Defesa | Mobilidade | Custo |
|---|---|---|---|---|
| Infantaria | Médio | Alto | Baixa | Baixo |
| Motorizada | Médio | Médio | Alta | Médio |
| Mecanizada | Alto | Alto | Alta | Alto |
| Blindada | Muito alto | Alto | Média | Muito alto |

- **Dois espaços de apoio por modelo:** engenharia, logística, artilharia, reconhecimento ou comunicações. Eles alteram atributos abstratos e a manutenção.
- **Atributos:**
  - ataque e defesa;
  - organização e moral;
  - efetivo;
  - mobilidade;
  - experiência.
- **Veterania:** recruta → treinada → regular → veterana → elite. Perder uma divisão veterana perde também a experiência dela. Pesquisas do SNPD permitem modernizar uma divisão mantendo parte da veterania.
- **Sem teto fixo de divisões.** O que limita é o que a nação consegue sustentar:
  - efetivo;
  - equipamentos;
  - Đ;
  - vagas de treinamento;
  - pesquisa;
  - manutenção.

Força aérea e naval ficam para depois, como sistemas de apoio e de controle de regiões.

## 4. População e mão de obra

- **População própria.** Cada nação tem uma população virtual, que independe do número de jogadores. Na DG ela começa com 100 mil habitantes, já distribuídos por faixas etárias.
- **O que muda a população:**
  - natalidade e mortalidade;
  - imigração e emigração;
  - saúde e educação;
  - habitação;
  - economia;
  - estabilidade.
- **Tempo demográfico.** **4 dias reais = 1 ano simulado.** Esse relógio é separado das durações de produção e combate.
- **Ciclo de vida:** nascimento ou imigração → educação → população ativa → trabalho ou reserva → aposentadoria, emigração ou morte.
- **Mão de obra compartilhada entre economia e defesa.** Um reservista não mobilizado continua no trabalho civil. Ele só sai do trabalho ao entrar em treinamento ou serviço, e é contado uma vez só. Por isso, ampliar o exército tem custo econômico.

Exemplo de um dia: +150 novos adultos, +60 imigrantes e −80 saídas dão +130 na população ativa.

## 5. Recrutamento e formação

O caminho é **recrutamento → treinamento → equipagem → mobilização**. O comandante gerencia divisões de contingentes simulados; nenhum jogador representa um soldado.

- **Recrutamento.** A taxa de adesão depende de:
  - remuneração;
  - atratividade da carreira;
  - população disponível;
  - investimento do governo;
  - capacidade de treinamento.
- **Centros de treinamento.** Limitam quantas formações correm ao mesmo tempo, não o total de divisões.

  Exemplo: 3 divisões, 2 vagas e 12 h cada. Duas ficam prontas em 12 h e a terceira em 24 h.
- **Perdas.** Reduzem a integridade das divisões. A recomposição consome reserva e equipamento. Sem recursos, a divisão fica desfalcada.

## 6. Batalhas e território

- **Resolução automática em ciclos.** Entram no cálculo:
  - ataque, defesa e efetivo;
  - organização e moral;
  - tecnologia, terreno e clima;
  - experiência e fortificações;
  - abastecimento;
  - ordens.

  Número maior de tropas não vence sozinho.
- **Ordens:**
  - treinar;
  - deslocar;
  - atacar e defender;
  - reorganizar;
  - recuar;
  - guarnecer.

  Toda ordem mostra custo e duração antes de ser dada.
- **Tela da batalha:**
  - local no mapa;
  - integridade aliada e adversária;
  - abastecimento;
  - progresso e duração estimada;
  - **próximo ciclo**.
- **Terreno.** Planície, montanha, floresta, deserto, cidade e costa alteram mobilidade, defesa, consumo e duração. O clima dá modificadores temporários.
- **Províncias.** Mudam de controle conforme as batalhas são resolvidas.

## 7. Produção, logística e comando

- **Produção.** Exército não surge de graça. Empresas e setores produzem recursos e equipamentos. A logística cuida de combustível, munição, suprimentos e manutenção. Faltar recurso dá penalidades progressivas.
- **Civis.** Sustentam a defesa pela produção e pela pesquisa, sem combater. A defesa disputa orçamento com as outras prioridades.
- **Estruturas permanentes:**
  - fortificações;
  - bases militares;
  - bases aéreas;
  - portos militares;
  - depósitos de suprimentos;
  - centros de treinamento.

  Elas podem virar prédios do Mundo.
- **Comando.** Patente e função dão a autorização de comandar. A promoção vem de provas, experiência e desempenho, como nas demais carreiras da Fase 4. As decisões seguem a Constituição fictícia.

## 8. Nações estrangeiras e diplomacia

- **Nações bot.** Cada uma tem população, economia, forças, tecnologia e liderança simulada.
- **Perfis:**
  - expansionista;
  - comercial;
  - pacifista;
  - militarista;
  - tecnocrática;
  - isolacionista.

  O perfil é uma tendência e pode mudar com os eventos.
- **Mesmas regras.** Os bots seguem as mesmas regras dos jogadores: sem recursos infinitos e sem ver o mapa inteiro. A dificuldade vem das decisões da IA, não de vantagens.
- **Diplomacia:**
  - acordos comerciais;
  - alianças;
  - pactos de não agressão;
  - sanções;
  - cooperação tecnológica;
  - tratados de paz.
- **Guerras entre bots.** Afetam preços, comércio, migração e diplomacia. Terminam em cessar-fogo, paz, rendição, cessão de território ou reparações. A exaustão de guerra pesa.
- **Continuidade.** Derrotar uma nação não encerra o jogo. Podem surgir novos países.

## Mapa de guerra em 3D (direção visual)

- **Base:** a mesma do Mundo (three.js, estilo cartoon flat, modelos feitos em código), numa escala continental.
- **Geografia fictícia** (decisão do dono): continentes e províncias inventados, coerentes com as nações do guia. Não usa a Terra real. O visual sai junto com o combate, na Fase 7.
- **Terreno:** um mapa-múndi com relevo leve. Montanha, floresta, deserto, planície, costa e cidades aparecem como modificadores visuais.
- **Províncias:** fronteiras desenhadas no chão, pintadas com a cor da nação que controla cada uma. A cor muda quando o controle muda.
- **Peças 3D, uma miniatura por tipo de divisão:**
  - infantaria, motorizada, mecanizada e blindada;
  - um selo com a veterania e uma barra de integridade.
- **Estruturas 3D:** fortificações, bases, depósitos, centros de treinamento, bases aéreas e portos.
- **Ordens:**
  - setas 3D para deslocamento e ataque;
  - um marcador de batalha com o progresso e o próximo ciclo.
- **Camadas do mapa:** político, terreno, abastecimento e diplomacia.
- **Interação:** o mesmo padrão do Mundo. Tocar abre um popup com as ações básicas (ordens) e as opções abrem uma tela completa (detalhe da divisão, da batalha ou da província).
- **Desempenho no celular:**
  - as províncias são agrupadas em blocos;
  - as peças são repetidas por instância (uma geometria para muitas peças);
  - o detalhe diminui conforme o zoom.

## Carreira do militar: serviços, risco e visão do mapa (proposta do dono, 18/12/2026)

Refinamento pedido pelo dono para a parte de conflito. Ainda é **proposta**: os pontos abertos estão no fim da seção.

- **Visão do mapa pela patente.** As patentes iniciais veem só uma área pequena do mapa de guerra 3D. A visão cresce a cada promoção.
- **Serviços pela patente.** Cada patente abre serviços no mapa 3D low poly (o mesmo mapa da Fase 7), escolhidos pelo padrão popup → tela completa:
  - **suaves**, para patentes baixas: transporte de mantimentos, manutenção de equipamentos e outros serviços básicos;
  - **de risco**: apoio em trincheiras e missões parecidas, que podem dar errado.
- **XP militar próprio** para promoção.
- **Como se resolve um serviço de risco:**
  1. primeiro um **sorteio** de sucesso, com chance definida no servidor;
  2. depois uma etapa de **mini jogo**: a pessoa pode falhar ou vencer.
- **Ganhando:** mais XP, promoção antecipada e acesso a serviços melhores.
- **Falhando:** uma penalidade de afastamento por um período, por exemplo **internação no hospital**, sem poder participar dos serviços. **Decidido (18/12/2026): só o afastamento**, sem perder Đ nem XP.
- **Comando de grupos:** a partir de **sargento**, a pessoa comanda grupos de combatentes. O tamanho do grupo, o risco, as atividades e as recompensas crescem com a patente.
- **Árvore de habilidades** casada com essa progressão.

**Como encaixa no que já está decidido:**

- usa as **tarefas persistentes** com duração real e o **combate em ciclos** (Modelo C), sem exigir que ninguém fique online;
- a promoção segue as carreiras da Fase 4: XP + desempenho + exame (o doc 12 propõe exame com 80%);
- o sorteio e o resultado do mini jogo ficam no servidor, como nos mini jogos atuais;
- aceleradores continuam sem valer em combate; a pergunta aberta é se valem para encurtar a internação.

**Pontos abertos:**

- patentes e o que cada uma vê e faz; tamanho dos grupos por patente;
- chance do sorteio por tipo de serviço e se a patente, o equipamento ou a árvore de habilidades mudam essa chance;
- quais mini jogos entram na etapa de risco;
- duração da internação e se é possível encurtá-la;
- se os serviços pagam Đ, só XP ou também aceleradores de produção militar;
- se essa carreira entra antes do combate completo, como uma primeira etapa da Fase 7;
- ramos e efeitos da árvore de habilidades.

## Pontos ainda abertos no guia

- Fórmula dos ciclos de combate, retirada e perdas.
- Valores de atributos, tempos, custos, vagas de centros e taxas de recrutamento.
- Ocupação territorial, paz, exaustão e recuperação após derrota.
- Força aérea e naval, informação do mapa (névoa) e comportamento dos bots.
- Como evitar nações inalcançáveis e como proteger jogadores offline.
- Revisão das atribuições institucionais pela Constituição fictícia.

**Próxima etapa recomendada pelo guia:**

1. Um protótipo simples de resolução de combate, para testar duração, mudanças de estado, relatórios e justiça com quem está offline.
2. Depois, integrar o combate à produção, à demografia, aos territórios e aos bots.
