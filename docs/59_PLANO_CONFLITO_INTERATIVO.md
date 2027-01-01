# 59 — Conflito mais interativo: plano

**Situação:** versão 4 do PDF, com 81 páginas, Marinha, Aeronáutica e 28 ideias destrinchadas, de 01/01/2027. À espera dele. Nada foi programado no jogo. O PDF é [`prototipo/Conflito_mais_interativo.pdf`](prototipo/Conflito_mais_interativo.pdf). O Conflito de hoje está no [doc 33](33_CONFLITO.md). De onde vem a força, com cidades e economia, está no [doc 66](66_CONFLITO_NO_NOVO_CONCEITO.md).

![Capa](assets/conflito-novo/capa.jpg)

## 1. O que o dono decidiu (29/12/2026)

| Assunto | Decisão |
| --- | --- |
| De quem é a tropa | Cada jogador tem a sua. As divisões da nação continuam no mapa, e a vitória dele as ajuda |
| Batalha | Ao vivo, com botão de pausa, de 3 a 5 minutos |
| Começo | Já como Soldado, com um pelotão pequeno e tutorial; cada patente abre mais |
| Contra quem | O computador. Ao mobilizar, a pessoa escolhe se convida alguém; nunca é obrigatório, e o convidado recebe aviso no celular |

### Comentários no PDF (29/12/2026)

| Pedido dele | Como ficou na versão 2 |
| --- | --- |
| Mais limite nas compras do dia para treinar mais tropas, com o dinheiro como limitador | Compra para a tropa **sem limite por dia**, só para o quartel e sem revenda. A cota de cada cidadão e das empresas não muda |
| Aprimorar a interface da batalha | Ordens no polegar, cartões dos pelotões, mapa pequeno, placar, chance antes de atacar, lista de ordens na pausa e avisos dos momentos importantes |
| Mais seis objetivos | Defender a vila, retirar os moradores, buscar o mapa, montar a ponte, parar o comboio e calar a artilharia. São 12 |
| Terreno diferente por dentro, não só em volta | Cada terreno tem construções, alturas e passagens próprias, com três campos sorteados (18 no total) |
| Quatro linhas em cada caminho da árvore, com habilidades que mudam o jogo | 85 habilidades: uma raiz e quatro linhas de quatro em cada caminho. A última de cada linha muda o jogo |

Escolhas nossas para atender aos pedidos, ainda não aprovadas: abrir no máximo 2 das 4 linhas de cada caminho; levar 2 habilidades que mudam o jogo por batalha; pelotões prontos esperam no alojamento sem limite, e a patente limita só quantos vão em cada batalha (sem isso, o limitador não seria o dinheiro).

## 2. O que falta ele confirmar

São sugestões nossas. Todo número é ilustrativo e, quando programado, entra em `settings`.

| Nº | Assunto | Proposta |
| --- | --- | --- |
| 1 | Custo do treino | Pão, tábua, aço, máquinas e um soldo em Đ, que vai para o Tesouro. A primeira infantaria é grátis |
| 2 | Tempo do treino | De 5 min a 4 h, com fila e aviso |
| 3 | Aceleradores | Só no treino |
| 4 | Derrota | Perde parte da tropa enviada; nunca Đ guardado, XP ou patente. Repor custa só o que se perdeu |
| 5 | Vitória | De 20 a 60 XP (no teto atual de 80 por dia), peças, medalhas e enfeites, sem Đ. Três batalhas com prêmio por dia |
| 6 | Coronel preso | Informação ou troca por material para a nação, sem violência |
| 7 | Efeito na guerra | Cada vitória tira de 1 a 3 dos 100 pontos de defesa da província, com limite por dia |
| 8 | Paz | Exercícios e missões de fronteira. Guerra só com o Alto Comando |
| 9 | Árvore | Por jogador, de 12 para 119 habilidades, abrindo 2 das 4 linhas de cada caminho |
| 10 | Quartel | Dentro da aba Conflito, sem ocupar lote no Mundo |
| 11 | Patente nas três forças | Uma só, com nomes próprios em cada força |
| 12 | Escolha da força | Como Cabo; troca uma vez por mês, sem perder nada |
| 13 | Porta-aviões | É da nação, feito com doações |
| 14 | Navio ou avião vencido | A tripulação se salva, ele volta ao conserto e a pessoa paga o dano |
| 15 | Ordem | Marinha na etapa 7 e Aeronáutica na 8 |

![Quartel](assets/conflito-novo/quartel.jpg)

## 3. Conteúdo

As oito tropas, os custos, as patentes, as 119 habilidades e as etapas estão em `scripts/prototipos/textos-conflito.mjs` (mar, ar e detalhe das ideias em `textos-forcas.mjs`), que alimentam as telas e o PDF. Não copie os valores para cá.

- **Nome:** “Esquadrão” já é o grupo de amigos (`/esquadrao`). A tropa do jogador se chama **pelotão**.
- **Árvore:** 15 pontos por caminho e 105 no total, em sete caminhos, a 75 XP por ponto. As 12 habilidades de hoje continuam com quem as tem.
- **Arte:** Hearts of Iron e Clash of Clans são só inspiração de ritmo e estrutura. Desenhos, nomes e regras são nossos.

![Batalha](assets/conflito-novo/s-batalha.jpg)

![Árvore](assets/conflito-novo/s-arvorona.jpg)

### Marinha e Aeronáutica (01/01/2027)

Pedido do dono. Cinco navios e seis aviões do jogador, um porta-aviões da nação, seis missões de cada força, dois caminhos novos na árvore, três zonas de mar perto da Costa do Poente e uma operação mensal com as três forças. Cenas em `conflito-forcas.ts`.

![Batalha no mar](assets/conflito-novo/n-campo.jpg)

![Batalha no ar](assets/conflito-novo/a-campo.jpg)

### As ideias (31/12/2026 e 01/01/2027)

O dono pediu para destrinchar as 20 ideias. Cada uma tem agora passos, o que dá, cuidado e etapa (`DETALHE`, em `textos-forcas.mjs`). Entraram mais oito, de mar e ar (21 a 28); dessas, recomendamos 21, 26 e 27.

O dono pediu mais ideias e o PDF remontado. As ideias estão em `IDEIAS`, em `textos-conflito.mjs`, com a nossa recomendação. **Nenhuma está aprovada.** Recomendadas para já: 1 (pelotão com história), 5 (coronéis conhecidos), 12 (ver de perto), 13 (operação da semana) e 16 (reconstruir a província).

- **Regras para todas:** sem Đ como prêmio, sem perda para outro jogador, nomes de pelotão em listas prontas, coronéis inventados.
- **Coronel e operação** são estado de cada cidadão, no servidor. A província reconstruída é da nação, com doação no molde das obras coletivas.
- **Apoio da cidade** (10) lê os índices do bairro e o nível do aeroporto; não cria pedido de avião.
- **Desafio do dia** (14) usa a mesma semente para todos e uma tropa fixa, fora do estoque do jogador.

![Coronéis](assets/conflito-novo/i-5.jpg)

![Província reconstruída](assets/conflito-novo/r-depois.jpg)

## 4. Notas técnicas para quando houver autorização

- **O servidor manda.** Sozinho: o servidor sorteia a semente e guarda a sessão; o celular manda as ordens com o tempo de cada uma, e o servidor refaz a batalha com a mesma regra pura (em `packages/shared`), de passo fixo. O prêmio sai dessa conta. A regra não pode depender de `Math.random`, do relógio nem de funções que variem entre aparelhos.
- **Em grupo:** a simulação roda no serviço de salas (`apps/rooms`, uma réplica), que já cuida do Infiltrados.
- **Gasto e perda:** o estoque da empresa e o Đ saem na mesma transação que põe o pelotão na fila, com chave de idempotência. Respeitar a ordem de travas do `CLAUDE.md`.
- **Compra para a tropa:** `market.citizen_daily_quota` hoje dá 0 pão, 20 tábuas, 10 de aço e 3 máquinas por cidadão. A compra nova é outra operação, com o preço do Mercado Nacional (`supplyPrice`), sai da carteira do cidadão e grava num estoque do quartel, fora de `companies`. Não mexer na cota geral: ela protege as vendas das empresas. A oferta mais barata de outro cidadão aparece ao lado.
- **Risco a simular:** compra sem limite cria demanda sem teto por pão, aço e máquinas. Conferir preço, inflação e quanto Đ sai de circulação.
- **Terreno:** altura, água, cobertura e passagem são dados do campo em `packages/shared`, lidos pela regra e pela cena. `conflito-terrenos.ts` só desenha.
- **Efeito na guerra:** `war.tick` lê a soma da província; a vitória do jogador nunca escreve direto nas divisões.
- **Avisos:** `servico` e `batalha` já existem em `PUSH_TOPICS`; o convite é assunto novo e não leva nome de pessoa.
- **Cenas:** as peças de `conflito-pecas.ts` usam o `Scene3D` do app e servem de ponto de partida. Medir num Android simples já na etapa da batalha.
- **Economia:** simular o consumo de pão, tábua, aço e máquinas antes de abrir a etapa do quartel (doc 19).

## 5. Etapas

Uma por vez, cada uma desligada até o dono abrir: (1) primeira batalha e tutorial, com pelotões emprestados e sem gasto; (2) quartel, treino e pelotão com história; (3) mapa vivo, efeito na guerra e reconstrução; (4) árvore grande; (5) coronéis, operações, objetivos, tropas e terrenos; (6) convite; (7) Marinha; (8) Aeronáutica e operação com as três forças.

Na versão 3, a batalha passou para antes do quartel, para saber cedo se comandar é divertido. É sugestão nossa, à espera dele.

## 6. Refazer o PDF

```bash
node scripts/prototipos/conflito.mjs /tmp/cf          # todas as imagens; aceita nomes de cena
node scripts/prototipos/pdf-conflito.mjs /tmp/cf /tmp/cf/plano.pdf
```

## 7. Vídeos de explicação (01/01/2027)

O dono pediu um vídeo que explique o PDF **etapa por etapa**, simples, para prender quem tem TDAH, e outro sobre o novo conceito ([doc 66](66_CONFLITO_NO_NOVO_CONCEITO.md)). São vídeos em pé (1080 × 1920), para ver no celular, e ficam fora do repositório, na pasta do projeto.

O que segura a atenção: uma ideia por cena; frase curta; a cena troca a cada 2 ou 3 segundos; legenda grande que acompanha a voz palavra por palavra; oito barrinhas no alto, que mostram quanto falta; número grande na abertura de cada etapa; resumo de quatro palavras no fim. O rodapé diz sempre que é um plano e ainda não está no jogo.

| Arquivo em `scripts/prototipos` | O que faz |
| --- | --- |
| `video-roteiros.mjs` | Os dois textos, com a cena e a etiqueta de cada frase |
| `video-voz.py` | Narração com a voz livre Kokoro (`pf_dora`), a hora de cada palavra e de cada corte |
| `video.mjs`, `video-quadro.ts` e `video.html` | Gravam cada corte, quadro a quadro: cena 3D, legenda, barras e etiqueta |
| `MEXE`, em `conflito-pecas.ts` | O movimento das peças: marcha, tiros, fumaça, explosão, mar, hélice e bandeira |
| `video-som.py` | Música e efeitos feitos na hora, mistura e vídeo final |

```bash
# pip install kokoro-onnx soundfile; modelo em /tmp/tts (kokoro.onnx e voices.bin)
V=CONFLITO   # ou CONCEITO
node -e "import('./scripts/prototipos/video-roteiros.mjs').then((m) => console.log(JSON.stringify(m.$V.flatMap((c) => c.cenas.map((x) => x[1])))))" > /tmp/v/$V/r.json
python scripts/prototipos/video-voz.py /tmp/v/$V/r.json /tmp/v/$V /tmp/tts
node scripts/prototipos/video.mjs $V /tmp/v/$V /tmp/cf prova   # uma foto por corte, para olhar antes
node scripts/prototipos/video.mjs $V /tmp/v/$V /tmp/cf
python scripts/prototipos/video-som.py /tmp/v/$V /tmp/v/$V.mp4
```
