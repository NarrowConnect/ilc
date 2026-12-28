# 53 — Etapas do bairro que cresce

> **Plano aprovado pelo dono em 27/12/2026** ("siga para o plano, pode separar as etapas e refinar"). Valem as 14 decisões do [doc 52](52_PLANO_BAIRRO_QUE_CRESCE.md). Cada etapa é uma entrega própria, com envio à `main` só com o pedido dele.

| Etapa | Entrega | Depende de | Migration | Simulação | Situação |
| --- | --- | --- | --- | --- | --- |
| 0 | Modo de manutenção (conversa própria) | – | – | Não | Na `main` ([doc 51](51_MANUTENCAO.md)) |
| 1 | Mapa novo e mudança grátis | – | `0052` | Não | Na `main` (falta o dono implantar e trocar o mapa) |
| 2 | Bairro vivo | 1 | `0053` | Feita | Na `main`, desligada (falta o dono implantar e abrir) |
| 3 | Polícia e bombeiros | 2 | `0054` | Não | Na `main` (falta o dono implantar e importar as provas) |
| 4 | Pesquisas no mapa e aviões | 1 | `0055` | Não | Na `main` (falta o dono implantar) |
| 5 | Empresa que cresce | – | `0056` | Feita | Na `main` (falta o dono implantar) |
| 6 | Porto e trem | 2 e 5 | `0057` | Feita | Na `main`, desligada (falta o dono implantar e abrir) |
| 7 | Quartel, aeroporto e níveis II e III | 3 e 6 | `0058` | Feita | Na `main` (falta o dono implantar; abre com o comércio do porto) |
| 8 | Móveis, máquinas e pão especial | 5 | `0059` | Feita | Na `main` (falta o dono implantar) |

**Regra de pronto, para todas:** testes de integração do que mexe com dinheiro ou estoque, telas vistas no navegador, valores no catálogo de `settings`, aviso novo em `PUSH_TOPICS`, documentação e data registrada no doc 40. Etapa que mexe na economia nasce com interruptor desligado, para o dono ligar.

## Etapa 1: mapa novo (na `main`)

| Conferência | Aviso ao jogador | Escolher o lote | Depois da mudança |
| --- | --- | --- | --- |
| ![Conferência](assets/bairro-novo/conferencia.jpg) | ![Aviso](assets/bairro-novo/aviso.jpg) | ![Escolher](assets/bairro-novo/escolher.jpg) | ![Mudou](assets/bairro-novo/mudou.jpg) |

- **Mapa:** `WORLD_SIZE` passou a 50. O bairro inicial tem 106 lotes, com três quadras novas de 25: Moradia nova, Recepção e Empresas. Hidrantes e postes da calçada são desenhados sozinhos ao longo das ruas, sem ocupar lote. As tampas de esgoto entram com a obra da rede, na etapa 2.
- **Lugares guardados:** `RESERVED_SITES`, em `world.ts`, marca onde entra cada obra. Ninguém põe lote ali (`RESERVED`).
- **Troca:** `planGrowth` (puro, em `world-template.ts`) decide; `growWorld` executa numa transação só, com a trava 727002 e isolamento `repeatable read`.
  - **O que o admin montou fica.** Só saem a borda de árvores antiga, árvores no caminho e lotes vazios em lugar guardado. É mais cuidadoso que o plano, que refazia tudo o que é público.
  - Lote com dono mantém o id. Só muda de lugar o que está numa obra futura ou numa rua nova: vai para a Recepção. Sem espaço para todos, a troca não começa (`RECEPTION_FULL`).
  - A conferência compara terrenos, obras, empresas, produções abertas, estoque e anúncios antes e depois. Diferença desfaz tudo.
  - O mapa anterior fica em `world_versions.snapshot`, e a auditoria guarda o de e o para. Não há botão de desfazer.
- **Mudança do jogador:** `plots.free_moves` começa em 1 para cada terreno e empresa, e a troca devolve a quem já usou. `moveLot` troca só o lote do terreno.
- **Aviso:** assunto novo "Seu terreno" e uma janela única ao abrir o Mundo.
- **Corrigido junto:** o lote de uma empresa encerrada aparecia como terreno esperando lugar e podia ocupar outro lote.

| Rota | Quem | O que faz |
| --- | --- | --- |
| `POST /world/plots/move` | cidadão | Muda `{ cnp, objectId }` para um lote livre, uma vez grátis |
| `GET /admin/world/growth` | admin | Conferência, sem gravar nada |
| `POST /admin/world/growth` | admin | Faz a troca, uma vez só |

**Para pôr no ar:** backup recente, ligar a manutenção (doc 51), deploy de `ilc-api`, `ilc-worker` e `ilc`, conferir e trocar em Mundo, Construir, **Conferir a troca**, e reabrir o jogo. Até a troca, o mapa de hoje aparece com um gramado vazio ao lado.

## Etapa 2: bairro vivo (na `main`)

![Telas](assets/bairro-vivo/telas.jpg)

![Os sete prédios](assets/bairro-vivo/predios.jpg)

Nasce **desligado** (`town.open` em 0): sem votação, sem obra e sem efeito na produção.

### Como funciona

| Parte | Regra |
| --- | --- |
| Atributos | Seis números de 0 a 100: gente atendida dividida pela população. Começam com 50 mil atendidos em cada conta. Água e esgoto dividem um atributo; Felicidade é a média dos outros com o lazer |
| Produção | Cada atributo em 70 ou mais soma 2%; abaixo de 40, tira 3%. Limites: +12% e −18%. Vale para todas as empresas e fica gravado no ciclo que começa |
| Educação | Os quizzes de todos somam até 10 pontos no dia (1 a cada 10 quizzes) |
| Saúde | Soma o índice de saúde da pesquisa |
| Votação | Até três obras liberadas, a do atributo mais fraco primeiro. Dura dois dias, voto secreto e único. Empate ou nenhum voto: vence a primeira da lista. Com uma só obra, ela abre sem votação |
| Verba | A obra vencedora espera até o Ministério da Infraestrutura ter o dinheiro. Ao abrir, a verba fica separada na conta `town:works`, com o preço travado; o que sobra volta |
| Tamanho | O pedido vale para 20 jogadores ativos na semana e acompanha o número real, de 0,25 a 10 vezes. Fica fixo quando a obra abre |
| Material | Sai do depósito da empresa e o governo paga pelo preço de compra do Mercado Nacional, com IC. Conta como venda no demonstrativo, no ILE, nas metas e nas medalhas |
| Sem usina | Cada cidadão compra até 20 tábuas e 10 kg de aço por dia nos recursos do dia (doc 14, seção 17) |
| Trabalho | Uma missão de carreira cumprida vale um dia, na obra **ou** num projeto nacional |
| Fim | Só depois do prazo mínimo. O prédio aparece no mapa. Quem deu um dia ou 20 unidades recebe 50 XP de carreira, e o nome entra na placa se a pessoa permite o nome no terreno |
| Fase | Vila, Bairro (7 obras), Cidade (16) e Metrópole (20). Nunca volta |

### Onde está

- **Regras puras:** `shared/town.ts`. **Domínio:** `core/town.ts`. **Job:** `town.tick`, a cada 5 minutos: fecha votação, abre e conclui obra e grava o retrato do dia.
- **Tabelas (`0053`):** `town_polls`, `town_poll_voters`, `town_votes`, `town_works`, `town_work_gifts`, `town_work_days` e `town_days`. Votos, entregas, dias e retratos são só inserção, por trigger. O voto não guarda quem votou; a lista de quem votou não guarda a escolha nem a hora.
- **Settings:** `town.open`, `town.attributes`, `town.works` e `town.vote_days`, todos ilustrativos.
- **Travas, nesta ordem:** mapa, empresa, obra.
- **Mapa:** os sete tipos têm `work: true` em `world.ts`. O admin move e gira, mas não coloca nem remove. A rede de esgoto é a Casa de bombas e põe tampas nas ruas.
- **Telas:** `/bairro` (`Town.tsx`), com Bairro, Obra ou Votação, Prontas e Administrar. No Mundo: canteiro em três fases, popup **Ajudar** e "Nosso bairro" em Lugares. Também em Para você hoje, no plano do dia e no assunto novo "Obras do bairro" dos avisos.

| Rota | Quem | O que faz |
| --- | --- | --- |
| `GET /town` | cidadão | Atributos, votação, obra, placas (e as obras liberadas, para o admin) |
| `POST /town/polls/:id/vote` | cidadão | Vota em `{ work }`, uma vez |
| `POST /town/works/:id/material` | cidadão | Entrega `{ companyId, product, qty, key }` |
| `POST /town/works/:id/work` | cidadão | Dá o dia de trabalho |
| `POST /admin/town/works/:id/cancel` | admin | Cancela, devolve a verba e audita. O material já foi pago e não volta |

### Simulação

Rodada em 27/12/2026 com `pnpm sim` (`--town 1` contra `--town 0`). Arquivos em [`simulacao/bairro/`](assets/simulacao/bairro/). O livro de contas fechou em todos os dias, sem conta negativa.

| Participantes | Dias | Obras prontas | Bônus no fim | PIB do último dia, sem e com o bairro | Pago às empresas |
| --- | --- | --- | --- | --- | --- |
| 20 | 30 | 6 | +10% | Đ9.768 e Đ10.029 | Đ4.799 |
| 20, com usinas garantidas | 30 | 6 | +10% | Đ11.004 e Đ11.292 | Đ4.799 |
| 20, outro sorteio | 30 | 6 | +8% | só com o bairro | Đ4.493 |
| 20 | 90 | 7 | 0 | só com o bairro | Đ4.989 |
| 90 | 30 | 3 | +4% | Đ13.860 e Đ14.072 | Đ12.668 |

- **O efeito na economia é pequeno:** o PIB do último dia sobe de 1,5% a 2,7%, e o Tesouro quase não muda.
- **O ritmo é de uma obra a cada cinco dias com 20 jogadores.** Com 90, cai para uma a cada dez, porque o pedido cresce e as serrarias e siderúrgicas não dão conta. Se incomodar, reduza `tabua` e `aco` em `town.works`.
- **A população cresce e o bônus se desfaz:** depois da sétima obra, no dia 32, os atributos saem da faixa alta em cerca de 20 dias. Pela mesma curva, sem obra nova cairiam abaixo de 40 perto do dia 145. As etapas 3, 6 e 7 trazem as obras seguintes.
- **Se ninguém ajudar em obra nenhuma,** os atributos caem abaixo de 40 perto do dia 50, e a produção perde os 18%. É a decisão do dono de o atributo baixo tirar produção.
- **Sem serraria e sem siderúrgica entre os jogadores,** nenhuma obra termina. Com os recursos do dia (doc 14, seção 17), as mesmas 20 pessoas terminam 3 obras em 20 dias, o mesmo ritmo de quem tem usinas.
- Os participantes simulados não respondem quizzes. O bônus diário de Educação e o interesse das pessoas em votar e ajudar só aparecem com gente de verdade.

### Pôr no ar

1. Deploy de `ilc-api`, `ilc-worker` e `ilc`. Sem APK novo.
2. Trocar o mapa (etapa 1), se ainda não foi trocado.
3. Distribuir o orçamento, para a Infraestrutura ter verba.
4. Em **Nosso bairro, Administrar**, tocar em **Abrir o bairro**.

## Etapa 3: polícia e bombeiros (na `main`)

> **Mudou em 28/12/2026:** as duas carreiras acabaram, os jogos são de todos e as ocorrências viraram Chamados, que qualquer cidadão atende. Vale o [doc 57](57_PLANO_SERVICOS_DA_CIDADE.md), etapa 2.

![Os quatro jogos](assets/bairro-etapa3/jogos.jpg)

![Ocorrências e a Segurança do bairro](assets/bairro-etapa3/ocorrencias.jpg)

![No mapa: caminhão, bombeiros, chamados e a delegacia à noite](assets/bairro-etapa3/mapa.jpg)

Só aparece com o bairro aberto (`town.open`) e com a delegacia ou o Corpo de Bombeiros pronto. O interruptor próprio é `town.incidents_open`.

### Como funciona

| Parte | Regra |
| --- | --- |
| Obras novas | Delegacia (900 tábuas, 600 kg de aço, 4 dias, Đ25.000), no lugar do posto do xerife, e Corpo de Bombeiros (900, 700, 4 dias, Đ25.000). Liberadas no nível Bairro |
| Polícia | Xerife, Policial, Investigador, Inspetor e Delegado. Jogos: Siga as Pistas e Trânsito Livre |
| Bombeiros | Brigadista, Bombeiro, Socorrista, Chefe de equipe e Comandante. Jogos: Água na Fumaça e Vistoria Segura |
| Ocorrências | Ronda, bicicleta perdida e trânsito parado (polícia); fumaça, gato na árvore e vistoria (bombeiros). Uma por carreira a cada 60 minutos, uma aberta por tipo |
| Atender | Só quem está na carreira. É uma partida do jogo daquele chamado; nota 60 ou mais resolve |
| O que rende | Até 25 XP de trabalho, dentro do teto do dia, e 1 ponto de Segurança para o bairro, até 10 por dia. Não paga Đ. Quem já tinha começado quando outro resolveu também recebe o XP, mas o ponto é um só |
| Prazo | De 80 minutos a 5 horas. Vencida, a ocorrência some sem consequência |

**Garantias, cobertas por teste:** ocorrência não altera casa, empresa, produção nem saldo; não há prisão, multa nem ação sobre outro jogador; o nome de quem atendeu não aparece para os outros.

### Onde está

- **Regras puras:** `shared/incidents.ts`, `shared/careers.ts` e `shared/arcade/{pistas,transito,fumaca,vistoria}.ts`. **Domínio:** `core/incidents.ts`. Quem abre e vence os chamados é o `town.tick`.
- **Tabela (`0054`):** `town_incidents`. A partida usa o motor de atividades, com o código `ocorrencia.<tipo>`.
- **Telas:** `/ocorrencias` (`Incidents.tsx`), balões e popup no Mundo, Segurança em Nosso bairro e item em Para você hoje. Assunto novo nos avisos: "Ocorrências".
- **Mapa:** viatura e caminhão seguem pela rua até o chamado, com um policial ou bombeiro ao lado (`world/life.ts`). É só cenário: não depende de quem atende.
- **Rotas:** `GET /town/incidents` (cidadão) e `POST /admin/careers/import` (admin).

### Perguntas das provas

As perguntas dos exames e os textos da Biblioteca **não estão no repositório**, que é público. O dono recebe um arquivo e o importa em **Conteúdo das carreiras, Importar arquivo**. Importar de novo não repete o que já existe. Sem o arquivo, ninguém consegue entrar nas duas carreiras.

### Pôr no ar

1. Deploy de `ilc-api`, `ilc-worker` e `ilc`. Sem APK novo.
2. Importar o arquivo das perguntas.
3. Com o bairro aberto, as duas obras entram na votação quando o bairro chega ao nível Bairro.

### O que falta conferir

- Celular de verdade: as partidas e o mapa foram vistos só no navegador, em 390 de largura.
- O ritmo de uma ocorrência por hora é ilustrativo. Com muita gente nas duas carreiras, pode ficar pouco.

## Etapa 4: pesquisas no mapa e aviões (na `main`)

| Campo | Indústria | Tocar na peça | Placa de pesquisa em andamento | Avião com faixa | Recados do admin |
| --- | --- | --- | --- | --- | --- |
| ![Campo](assets/bairro-etapa4/campo.jpg) | ![Indústria](assets/bairro-etapa4/industria.jpg) | ![Peça](assets/bairro-etapa4/peca.jpg) | ![Placa](assets/bairro-etapa4/placa.jpg) | ![Avião](assets/bairro-etapa4/aviao.jpg) | ![Recados](assets/bairro-etapa4/recados.jpg) |

### Como funciona

| Parte | Regra |
| --- | --- |
| Peças | Cada pesquisa tem uma peça (eram 37; a etapa 7 levou a 42). Pronta, ela aparece no bairro; em andamento, há uma placa no lugar. O efeito da pesquisa não muda |
| Quando vale | Assim que o deploy terminar, mesmo com o bairro vivo desligado. As pesquisas já concluídas aparecem na hora |
| Lugar | Calculado no aparelho: o preferido ou, se estiver ocupado, o livre mais perto. Desvia de tudo o que existe e dos lugares de obra futura. Sem espaço, a peça não aparece |
| O que não é | A peça não é objeto do mapa: não ocupa lote, não impede construção e não se move no Construir. Se alguém construir ali, ela muda de lugar. Árvore e flor debaixo dela só deixam de ser desenhadas |
| Tocar | Popup com o nome, o que a peça mostra e **Ver pesquisas**. Em Governo, Ciência, cada pesquisa diz o que mudou no bairro e tem **Ver no mapa** |
| Sem lugar fixo | Rodovias modernas põe canteiro nas ruas; Cidades inteligentes põe semáforo nos cruzamentos; Satélites e Estação orbital passam no céu à noite |
| Avião | Um por vez. O primeiro sai 20 segundos depois de abrir o Mundo e os outros a cada `town.plane_minutes` (5, `ilustrativo`; 0 desliga). Tocar nele leva ao assunto |
| O que ele diz | Recados do admin e pesquisa concluída nas últimas 24 horas. Com o bairro aberto, também votação, obra em andamento e obra pronta nas últimas 24 horas. Nunca leva texto de jogador |
| Quando não passa | Com janela, ferramenta ou tela aberta, no modo economia e com movimento reduzido |
| Recado | Em Nosso bairro, Administrar: de 3 a 40 letras, de 1 hora a 7 dias, até três no ar. Fica na auditoria |
| Aviso no celular | Assunto **Pesquisas no bairro**, uma vez por pesquisa concluída (doc 36) |

### Onde está

- **Regras:** `packages/shared/src/tech-props.ts` (peça, lugar e texto) e `planes.ts` (limites do recado). Pesquisa nova em `SEED_TECHS` precisa de uma peça: o teste cobra.
- **Servidor:** `packages/core/src/planes.ts`. Tabela `town_banners`, migration `0055`.
- **Mapa:** em `apps/web/src/world`, `tech-parts.ts` (peças básicas), `tech-models.ts` (os modelos), `techs.ts` (desenho e toque) e `plane.ts` (avião).

| Rota | Quem | O que faz |
| --- | --- | --- |
| `GET /world` | cidadão | Passa a trazer `techs` e `planes` |
| `GET /admin/town/banners` | admin | Recados no ar |
| `POST /admin/town/banners` | admin | Cria com `{ text, hours }` |
| `POST /admin/town/banners/:id/end` | admin | Tira do ar antes da hora |

### Peso

Com 36 peças e uma placa no mapa, o quadro passa de 164 mil para 189 mil triângulos e de 22 para 26 chamadas de desenho.

### Pôr no ar

1. Deploy de `ilc-api`, `ilc-worker` e `ilc`, nessa ordem. Não precisa de APK novo.
2. Nada para ligar. Para calar os aviões, ponha 0 em `town.plane_minutes`, na Configuração.

### O que falta conferir

- Medir num celular de verdade.

## Etapa 5: empresa que cresce (na `main`)

| Ampliar | Obra no mapa | Três etapas no lote | Produção |
| --- | --- | --- | --- |
| ![Ampliar](assets/bairro-etapa5/ampliar.jpg) | ![Obra](assets/bairro-etapa5/obra.jpg) | ![Mapa](assets/bairro-etapa5/mapa.jpg) | ![Produção](assets/bairro-etapa5/producao.jpg) |

### Como funciona

| Parte | Regra |
| --- | --- |
| Cadeias | Fazenda, moinho e padaria; madeireira e serraria; mineradora e siderúrgica. A empresa cresce para a etapa vizinha, para a frente ou para trás |
| Preço e prazo | Segunda etapa: Đ 2.500 e 24 horas. Terceira: Đ 4.500 e 48 horas. Sai do caixa livre da empresa para o Tesouro. Uma obra por vez |
| Durante a obra | As outras etapas continuam produzindo. No mapa aparece o guindaste |
| Produção | Cada etapa tem o próprio ciclo e todas trabalham ao mesmo tempo |
| O que é comum | Lote, depósito, caixa, nível e equipe valem para todas as etapas |
| Destino | O que uma etapa faz pode ir todo para a seguinte, metade ou ser todo vendido. A escolha só guarda uma parte e muda a venda sugerida: o dono ainda pode vender à mão |
| Automático | O limite de ciclos vale por etapa. Etapa que depende da anterior espera o material da própria empresa, sem comprar fora |
| Equipe | O salário de referência é a soma das etapas prontas. Ao terminar uma obra, o de quem já trabalha sobe junto. O salário continua sendo parte do lucro (doc 46) |
| Falência | As etapas saem com a empresa. Produção já vencida entra no depósito antes da liquidação |

### Onde está

| Parte | Arquivo |
| --- | --- |
| Regras puras | `packages/shared/src/stages.ts` (cadeias, preço, destino) |
| Domínio | `expandCompany`, `completeStages` e `setStageKeep`, em `packages/core/src/companies.ts` |
| Banco | Migration `0056`: `company_stages` e `production_runs.activity`. Cria a primeira etapa de cada empresa de hoje. Um ciclo aberto por empresa e etapa |
| Settings | `cne.expansions` (preço e horas) e `cne.expansions_open` (0 fecha só as ampliações novas) |
| Job | O mesmo `cne.complete_runs`, a cada minuto, conclui as obras antes dos ciclos |
| Telas | `Stages.tsx` (linha das etapas, destino, ampliar) dentro de `Company.tsx`; "Vale a pena?" por etapa |
| Mapa | `firm`, em `world/models.ts`: monta as etapas no mesmo lote |
| Aviso no celular | "Ampliação pronta", no assunto obras e produção |

| Rota | O que faz |
| --- | --- |
| `POST /companies/:id/stages` | Começa a obra de uma etapa (`activity`) |
| `POST /companies/:id/keep` | Muda o destino (`activity`, `keepPct`: 100, 50 ou 0) |
| `POST /companies/:id/runs` | Aceita `activity`, para escolher a etapa |
| `GET /companies/:id/worth` | Aceita `activity`, para ver a conta de uma etapa |

### Simulação

90 dias, 40 participantes e 28 empresas, com e sem ampliação. Nenhuma regra do dinheiro foi quebrada. Arquivos em `docs/assets/simulacao/bairro/` (`sim-90d-40b-s1` e `sim-90d-40b-s1-ampliada`).

| No fim | Sem ampliar | Com ampliação |
| --- | --- | --- |
| Produção do país no último dia | Đ 12.277 | Đ 21.858 |
| Etapas em funcionamento | 28 | 65 |
| Pães vendidos por dia | 1.248 | 10.400 (tudo o que o país compra) |
| Inflação | 0 | 0 |

| Lucro por empresa em 90 dias (média, com ampliação) | Đ |
| --- | --- |
| Só fazenda | 18.900 |
| Fazenda, moinho e padaria | 57.200 |
| Madeireira e serraria | 40.400 |
| Mineradora e siderúrgica | 42.200 |

**O que pede atenção:**

- **Quem fica com uma etapa só pode ganhar menos.** Uma padaria que nunca ampliou caiu de Đ 6.800 para Đ 2.900 no período, porque mais gente vende pão.
- **O pão chega ao limite.** Com 40 participantes, o país já compra tudo o que quer por dia. O porto (etapa 6) abre outra saída.
- **O fundo do Mercado Nacional gasta cerca de três vezes mais rápido** e é reposto pela Reserva: ela foi de Đ 8,0 para Đ 7,4 milhões em 90 dias. Vale acompanhar no Portal da Transparência.

### Pôr no ar

1. Deploy de `ilc-api`, `ilc-worker` e `ilc`, nessa ordem, com a manutenção ligada (doc 51). Não precisa de APK novo.
2. As ampliações já nascem abertas. Para fechar as novas, ponha 0 em `cne.expansions_open`, na Configuração.

### O que falta conferir

- Medir num celular de verdade.
- **Pão especial**, do plano, fica para quando houver quem o compre (etapas 6 ou 8). Marcenaria e máquinas são da etapa 8.

## Etapa 6: porto e trem (na `main`, desligada)

| Porto | Mapa | Noite | Carregar | Trem | Enfeites |
| --- | --- | --- | --- | --- | --- |
| ![Porto](assets/bairro-etapa6/tela-porto.jpg) | ![Mapa](assets/bairro-etapa6/mapa-porto.jpg) | ![Noite](assets/bairro-etapa6/mapa-noite.jpg) | ![Carregar](assets/bairro-etapa6/tela-navio.jpg) | ![Trem](assets/bairro-etapa6/tela-trem.jpg) | ![Enfeites](assets/bairro-etapa6/tela-enfeites.jpg) |

### Obras novas

Sete obras da fase Cidade (sete obras prontas ou mais): tratamento de água, tratamento de esgoto, hospital, escola técnica, armazém de alimentos, estação de trem e porto. A estação pede a pesquisa Ferrovias modernas e o porto pede Portos modernos. As duas não somam atributo: abrem algo novo (`brings`). Com a pesquisa pronta, uma delas ocupa sempre a terceira vaga da votação, para não ficar para o fim.

### Regras

| Parte | Regra |
| --- | --- |
| Caixa do porto | Conta `trade_fund`. A Reserva põe Đ 100 mil uma vez só, quando o porto está pronto e o comércio é aberto. Depois, só as compras de enfeites repõem |
| Limite | O porto encomenda até Đ 2 mil por dia. Navio só encosta se couber pelo menos metade de uma carga no limite e no caixa |
| Navio | Um por vez, com carga de cerca de Đ 1.600. Fica de 1 a 3 dias, ou sai quando enche. Preço e quantidade ficam travados quando ele encosta |
| Produto | Só o que alguma empresa ativa faz. Os dois próximos navios aparecem na fila |
| Preço | 25% acima do que o Mercado Nacional paga na hora. Comprar do Mercado para embarcar nunca dá lucro (há teste) |
| Parte de cada um | Até um quarto da carga por pessoa, somando as empresas dela |
| Pagamento | Na hora do embarque, com IC. Conta na receita, no ILE, no PIB, nas medalhas, no plano do dia e nas missões |
| Trem | Sai às 8h, 14h e 20h, com até 200 unidades por empresa. Leva sozinho o que um navio no cais compra. Nunca toca no que está guardado para a próxima etapa nem no mínimo pedido pelo dono (nada, 100 ou 300) |
| Enfeites | Oito, de Đ 150 a Đ 2.500, pagos pela carteira. Um de cada por cidadão e um à mostra por terreno, com troca livre |

### Onde está

| Parte | Arquivo |
| --- | --- |
| Regras puras | `packages/shared/src/port.ts` |
| Domínio | `packages/core/src/port.ts` (`portTick`, `loadShip`, `trainTick`, `buyImport`) |
| Banco | Migration `0057`: `trade_ships`, `export_loads`, `train_plans`, `train_trips`, `imported_items` e a visão `outside_sales`, que junta as vendas para obras e navios. `export_loads` e `train_trips` não aceitam edição nem exclusão |
| Settings | `trade.open`, `trade.fund_cents`, `trade.daily_limit_cents`, `trade.ship`, `trade.train` e `trade.imports` |
| Job | `trade.tick`, a cada 5 minutos: navios e, na hora marcada, o trem |
| Rotas | `GET /port`, `POST /port/ships/:id/load`, `POST /port/train`, `POST /port/imports/:item/buy` e `/place` |
| Telas | `Port.tsx` (`/porto`, `#trem` e `#enfeites`), aberta pelo prédio, pelo navio, pelos avisos e por "Para você hoje" |
| Mapa | `world/harbor.ts` (mar, navios e trem), `harbor-models.ts` (peças) e `mb.ts` (cores e montador, separados de `models.ts`). O mar aparece desde a obra do porto |
| Aviso no celular | Assunto novo "Porto e trem": navio que compra o que a pessoa tem, última chamada e trem que saiu sem carga |

### Simulação

90 dias, 40 participantes e 28 empresas que ampliam, com e sem porto (`--port 1`). Nenhuma regra do dinheiro foi quebrada. Arquivos em `docs/assets/simulacao/bairro/`.

| No fim | Sem porto | Com porto |
| --- | --- | --- |
| Navios que encostaram | 0 | 74 |
| Vendido a outros países | 0 | Đ 103.192 (30% pelo trem) |
| Enfeites comprados | 0 | Đ 40.750 |
| Caixa do porto | – | Đ 37.558 |
| Inflação | 0 | 0 |

**O que pede atenção:**

- **O caixa do porto encolhe.** Saem cerca de Đ 1.150 e voltam cerca de Đ 450 por dia. Nesse ritmo ele dura perto de cinco meses. Quando acaba, nenhum navio encosta até entrar dinheiro de enfeites: ninguém perde nada.
- **O porto vende pouco perto do que o país produz.** É um extra para quem joga todo dia, não a saída para toda a sobra de pão. O limite por dia é o botão para isso.
- Nos simulados, a compra de enfeites é um palpite. Só gente de verdade mostra o ritmo.

### Pôr no ar

1. Deploy de `ilc-api`, `ilc-worker` e `ilc`, nessa ordem, com a manutenção ligada (doc 51). Não precisa de APK novo.
2. O bairro escolhe e constrói o porto e a estação, como qualquer obra.
3. Com o porto pronto, abra a tela Porto e toque em **Abrir o comércio**.

### O que falta conferir

- Medir num celular de verdade.
- O segundo lugar no cais e os níveis do porto são da etapa 7. O pão especial e os móveis são da etapa 8.

## Etapa 7: quartel, aeroporto e níveis (na `main`)

| Aeroporto I | Aeroporto III | Porto III | Quartel |
| --- | --- | --- | --- |
| ![Aeroporto I](assets/bairro-etapa7/mapa-aeroporto-1.jpg) | ![Aeroporto III](assets/bairro-etapa7/mapa-aeroporto-3.jpg) | ![Porto III](assets/bairro-etapa7/mapa-porto-3.jpg) | ![Quartel](assets/bairro-etapa7/mapa-quartel.jpg) |

| Tela do Aeroporto | Mandar um pedido | Votação | Teatro e estádio |
| --- | --- | --- | --- |
| ![Aeroporto](assets/bairro-etapa7/tela-aeroporto.jpg) | ![Mandar](assets/bairro-etapa7/tela-mandar.jpg) | ![Votação](assets/bairro-etapa7/votacao.jpg) | ![Teatro e estádio](assets/bairro-etapa7/mapa-teatro-e-estadio.jpg) |

### Obras novas

| Obra | Material | Dias | O que traz |
| --- | --- | --- | --- |
| Quartel | 1.500 tábuas, 1.200 aços | 5 | Segurança para mais 10 mil; abre os serviços militares |
| Teatro | 900 e 400 | 5 | Lazer para mais 30 mil |
| Estádio | 1.500 e 1.500 | 8 | Lazer para mais 50 mil |
| Aeroporto | 2.500 e 3.000 | 14 | Pedidos com pressa de outros países; pede a pesquisa Aviação civil |
| Porto II e III | o mesmo do porto | 10 | Dois e três navios ao mesmo tempo; Terminal de contêineres e Porto automático |
| Aeroporto II e III | o mesmo do aeroporto | 14 | Dois envios por dia; depois, mais horas de prazo e segunda pista; Carga aérea e Aeroporto internacional |

As quatro primeiras são da fase Metrópole: entram na votação com 16 obras prontas. Os níveis não contam para a fase.

### Regras

- **Nível:** é uma obra coletiva comum, em cima do prédio que já existe. Ele continua funcionando durante a obra, com um guindaste no mapa. Ao terminar, o `kind` do prédio muda e o lugar é o mesmo.
- **Votação:** duas obras que cuidam de atributo e uma que abre algo novo. Quando faltam as primeiras, as que abrem completam as três opções.
- **Aeroporto no mapa:** ocupa 29×9 e tira 18 pontas de rua que ficam embaixo dele (`paves`). Cancelar a obra devolve as ruas.
- **Pedido de avião:** até três abertos, chegam das 7h às 21h, com pelo menos 90 minutos entre um e outro. Vale Đ 60 a 160, espera de 3 a 6 horas (6 a 12 no nível III) e paga 40% a mais que o Mercado Nacional.
- **Quem manda:** uma empresa só, com o pedido inteiro. É pago na hora, com IC, e o avião parte. Um envio por dia para cada pessoa; dois no nível II.
- **Dinheiro:** sai do mesmo caixa e do mesmo limite por dia do porto. Os aviões usam até 30% do limite. Pedido que venceu devolve a sua parte.
- **Comprar no Mercado Nacional para mandar de avião** rende menos de 10%, num pedido pequeno por dia. É pouco para virar atalho; há teste que segura esse teto.

### Onde está

| Parte | Onde |
| --- | --- |
| Regras puras | `shared/town.ts` (`TOWN_WORKS`, `workBefore`, `workLevel`), `shared/port.ts` (`nextFlight`, `flightsPerDay`, `shipBerths`) e `baseKind` em `world.ts` |
| Dinheiro e estoque | `core/port.ts` (`openFlight`, `sendFlight`, `airportOverview`), pelo mesmo caminho do navio |
| Tabelas | `trade_ships.via` separa navio e avião; `outside_sales` tem o comprador `aviao` |
| Settings | `trade.flight` e as obras novas em `town.works` |
| Rotas | `GET /airport` e `POST /airport/flights/:id/send` |
| Telas | `Airport.tsx` (`/aeroporto`), níveis em `Port.tsx`, partes comuns em `port-parts.tsx` |
| Mapa | `world/city-models.ts` (prédios) e `airfield.ts` (aviões parados e decolagem) |
| Pesquisas | Cinco novas em `SEED_TECHS`, com peça em `TECH_PROPS`: são 42 |
| Aviso no celular | No assunto do porto, que passou a se chamar "Porto, trem e aeroporto" |

### Simulação

90 dias, 40 participantes e 28 empresas que ampliam (`--port 1 --air 1` e `--air 3`). Nenhuma regra do dinheiro foi quebrada. Arquivos em `docs/assets/simulacao/bairro/`.

| No fim | Só o porto | Aeroporto I | Porto e aeroporto III |
| --- | --- | --- | --- |
| Navios que encostaram | 74 | 76 | 81 |
| Pedidos de avião | 0 | 601 | 426 |
| Vendido a outros países | Đ 103.192 | Đ 130.232 | Đ 140.733 |
| Por avião | 0 | Đ 24.577 | Đ 33.750 |
| Caixa do porto | Đ 37.558 | Đ 10.518 | Đ 17 |
| Inflação | 0 | 0 | 0 |

**O que pede atenção:** com o aeroporto, o caixa do porto dura cerca de três meses, contra cinco só com o porto. Quando ele acaba, navios e aviões esperam a compra de enfeites, e ninguém perde nada. As saídas são baixar o limite por dia ou dar mais motivo para comprar enfeites. A simulação começa com tudo pronto; no jogo, cada nível leva semanas.

### Pôr no ar

1. Deploy de `ilc-api`, `ilc-worker` e `ilc`, nessa ordem, com a manutenção ligada (doc 51). Não precisa de APK novo.
2. As obras e as pesquisas aparecem sozinhas quando chega a vez de cada uma. O aeroporto abre junto com o comércio do porto (`trade.open`).

### O que falta conferir

- Medir num celular de verdade. No modo economia do mapa, o avião some em vez de decolar.

## Etapa 8: móveis, máquinas e pão especial (na `main`)

![Fábrica de máquinas no mapa e mesa no terreno](assets/bairro-etapa8/mapa.jpg)

As cadeias da madeira e do minério ganham a terceira etapa, e a padaria ganha uma segunda receita. Cada produto novo serve para algo no jogo, além de vender.

### Regras

| Produto | Quem faz | Por ciclo | Tempo | Referência | Para que serve |
| --- | --- | --- | --- | --- | --- |
| Pão especial | Padaria, se o dono escolher | 40 kg de farinha → 60 un. | 6 h | Đ 2,60 | Outro mercado quando o pão comum enche |
| Móveis | Marcenaria, depois da serraria | 40 tábuas → 20 un. | 4 h | Đ 6,50 | Vender ou montar enfeites do terreno |
| Máquinas | Fábrica de máquinas, depois da siderúrgica | 40 kg de aço → 20 un. | 5 h | Đ 8,00 | Vender ou instalar na empresa |

- **Ampliar:** mesmo preço e mesma obra da terceira etapa que já valiam (`cne.expansions`: Đ 4.500 e 48 h). Também dá para abrir uma empresa já como marcenaria ou fábrica de máquinas.
- **Pão especial:** o dono troca a receita na aba Produção. Vale a partir do próximo ciclo e pode voltar quando quiser. O ciclo em andamento não muda.
- **Máquinas:** instalar gasta 5 do estoque por etapa pronta, vezes a produção do nível. Todo ciclo que **começar** nos 7 dias seguintes leva 10% menos tempo. Não acumula: só dá para instalar outras quando as atuais param.
- **Enfeites de móveis:** banco (20), mesa (40), balanço (70) e pergolado (120 móveis). Cada pessoa tem um de cada, para sempre, no mesmo baú dos enfeites de fora; cada terreno mostra um por vez. Não depende do porto.
- **Recursos do dia:** 5 móveis e 3 máquinas por cidadão. Pão especial não entra.
- **Outros países:** navios e aviões pedem os três produtos quando alguém no bairro os faz.
- **Inflação:** os três ficam com peso zero na cesta, para não mexer no índice que o dono já acompanha.

### Onde está

| Parte | Onde |
| --- | --- |
| Regras puras | `shared/stages.ts` (`CHAINS`, `SPECIALS`, `madeBy`, `machinesNeeded`) e `shared/furniture.ts` |
| Produção | `core/companies.ts` (`recipeOf`, `runPlan`, `setStageRecipe`, `installMachines`) |
| Enfeites | `core/port.ts` (`ornamentsOverview`, `makeFurniture`, `placeImport`) |
| Banco | `companies.machines_until`, `company_stages.special` e os motivos de estoque `maquina` e `movel`. A migration `0059` completa os mapas já gravados em `settings`: o que o admin editou vence |
| Settings | `cne.special_recipes`, `cne.machines` e `cnp.furniture`, todos ilustrativos |
| Rotas | `POST /companies/:id/recipe`, `POST /companies/:id/machines`, `GET /ornaments`, `POST /ornaments/:item/make` e `/place` |
| Telas | `Company.tsx`, `Machines.tsx`, `RecipeChoice` em `Stages.tsx` e `Ornaments.tsx` (`/enfeites`) |
| Mapa | `marcenaria` e `fabrica_maquinas` em `world/models.ts`; os quatro móveis em `world/harbor-models.ts` |

Quem pergunta o que uma etapa faz usa `madeBy(etapa)`, nunca só `MAKES`.

![Receita, estoque e máquinas](assets/bairro-etapa8/empresa.jpg)

![Enfeites e Vale a pena](assets/bairro-etapa8/enfeites.jpg)

### Simulação

90 dias, 40 participantes, 28 empresas que ampliam, porto e aeroporto no nível I (`--expand 1 --air 1 --goods 1`). Nenhuma regra do dinheiro foi quebrada. Arquivos em `docs/assets/simulacao/bairro/`.

| No fim | Etapa 7 | Com a etapa 8 |
| --- | --- | --- |
| Etapas prontas | 65 | 70 |
| Fundo do Mercado Nacional | Đ 68.213 | Đ 82.960 |
| Caixa do porto | Đ 10.518 | Đ 34.886 |
| Vendido a outros países | Đ 130.232 | Đ 105.864 |
| Produção do último dia | Đ 24.409 | Đ 20.823 |
| Pão comum vendido no último dia | 11.952 | 2.208 |
| Inflação | 0 | 0 |

- No último dia o país comprou 960 móveis, 646 máquinas e 372 pães especiais.
- Os participantes montaram 24 enfeites, e em média 18 das 28 empresas ficaram com máquinas funcionando.
- **A comparação não é só da etapa:** com nove atividades, o sorteio inicial das empresas muda, e há menos padarias. Por isso a produção total menor não quer dizer que a etapa piora a economia. O que a simulação mostra é que ela não cria inflação nem esvazia os fundos mais depressa.

### Pôr no ar

1. Deploy de `ilc-api`, `ilc-worker` e `ilc`, nessa ordem, com a manutenção ligada (doc 51). Não precisa de APK novo.
2. Vale desde o deploy, junto com as ampliações (`cne.expansions_open`). Para segurar as etapas novas, feche as ampliações.

### O que falta conferir

- Medir num celular de verdade.
- Os preços, a demanda e o efeito das máquinas são ilustrativos: o dono pode mudar na Configuração.

## Índices no mapa e bônus das construções (27/12/2026)

Pedido do dono, com um desenho por cima da tela do Mundo.

- **Painel no mapa:** à esquerda, abaixo do título, o número geral da cidade, que é a média dos seis índices. Tocar abre os seis com a porcentagem e o efeito na produção. Tocar num índice diz o que está somando nele. Um ponto vermelho avisa que há índice baixo escondido pela média. Só aparece com o bairro aberto, e some ao construir ou escolher lote.
- **Construções:** o balão e a tela de cada obra coletiva dizem quantos pontos ela soma e quantos habitantes atende; no canteiro, quanto vai somar. Porto e aeroporto listam o que cada nível traz. As obras prontas mostram o mesmo em Nosso bairro, e as pesquisas no mapa mostram o efeito.
- **Empresa:** o bônus de produção abre em partes (atividade do dia, equipe, pesquisas, habilidades e índices da cidade), com zero no que ainda não soma. Subir de nível mostra a produção antes e depois.
- **Casa do terreno:** a tela diz que a casa só muda o visual e não soma bônus. É o que já valia.
- **Técnico:** `townSources` faz a mesma conta de `townAttributes` e as partes fecham com o número da tela; o que passa de 100 numa conta não aparece. `mapTown` devolve `city` e `gives` por obra, e `runPlan` devolve `bonusParts`. Textos e painel em `apps/web/src/screens/city-parts.tsx`. **Nenhuma regra nem valor da economia mudou.**
