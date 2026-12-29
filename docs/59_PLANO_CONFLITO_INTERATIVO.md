# 59 — Conflito mais interativo: plano

**Situação:** PDF de 32 páginas entregue em 29/12/2026, à espera do dono. Nada foi programado no jogo. O PDF é [`prototipo/Conflito_mais_interativo.pdf`](prototipo/Conflito_mais_interativo.pdf). O Conflito de hoje está no [doc 33](33_CONFLITO.md).

![Capa](assets/conflito-novo/capa.jpg)

## 1. O que o dono decidiu (29/12/2026)

| Assunto | Decisão |
| --- | --- |
| De quem é a tropa | Cada jogador tem a sua. As divisões da nação continuam no mapa, e a vitória dele as ajuda |
| Batalha | Ao vivo, com botão de pausa, de 3 a 5 minutos |
| Começo | Já como Soldado, com um pelotão pequeno e tutorial; cada patente abre mais |
| Contra quem | O computador. Ao mobilizar, a pessoa escolhe se convida alguém; nunca é obrigatório, e o convidado recebe aviso no celular |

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
| 9 | Árvore | Por jogador, de 12 para 45 habilidades, com uma escolha que se exclui em cada caminho |
| 10 | Quartel | Dentro da aba Conflito, sem depender do plano das ilhas |

![Quartel](assets/conflito-novo/quartel.jpg)

## 3. Conteúdo

As oito tropas, os custos, as patentes, as 45 habilidades e as etapas estão em `scripts/prototipos/textos-conflito.mjs`, que alimenta as telas e o PDF. Não copie os valores para cá.

- **Nome:** “Esquadrão” já é o grupo de amigos (`/esquadrao`). A tropa do jogador se chama **pelotão**.
- **Árvore:** 12 pontos por caminho e 60 no total, a 75 XP por ponto. As 12 habilidades de hoje continuam com quem as tem.
- **Arte:** Hearts of Iron e Clash of Clans são só inspiração de ritmo e estrutura. Desenhos, nomes e regras são nossos.

![Batalha](assets/conflito-novo/s-batalha.jpg)

![Árvore](assets/conflito-novo/s-arvorona.jpg)

## 4. Notas técnicas para quando houver autorização

- **O servidor manda.** Sozinho: o servidor sorteia a semente e guarda a sessão; o celular manda as ordens com o tempo de cada uma, e o servidor refaz a batalha com a mesma regra pura (em `packages/shared`), de passo fixo. O prêmio sai dessa conta. A regra não pode depender de `Math.random`, do relógio nem de funções que variem entre aparelhos.
- **Em grupo:** a simulação roda no serviço de salas (`apps/rooms`, uma réplica), que já cuida do Infiltrados.
- **Gasto e perda:** o estoque da empresa e o Đ saem na mesma transação que põe o pelotão na fila, com chave de idempotência. Respeitar a ordem de travas do `CLAUDE.md`.
- **Efeito na guerra:** `war.tick` lê a soma da província; a vitória do jogador nunca escreve direto nas divisões.
- **Avisos:** `servico` e `batalha` já existem em `PUSH_TOPICS`; o convite é assunto novo e não leva nome de pessoa.
- **Cenas:** as peças de `conflito-pecas.ts` usam o `Scene3D` do app e servem de ponto de partida. Medir num Android simples já na etapa 2.
- **Economia:** simular o consumo de pão, tábua, aço e máquinas antes de abrir a etapa 1 (doc 19).

## 5. Etapas

Uma por vez, cada uma desligada até o dono abrir: (1) quartel e treino; (2) primeira batalha e tutorial; (3) mapa vivo e efeito na guerra; (4) árvore grande; (5) objetivos, tropas e terrenos; (6) convite.

## 6. Refazer o PDF

```bash
node scripts/prototipos/conflito.mjs /tmp/cf          # todas as imagens; aceita nomes de cena
node scripts/prototipos/pdf-conflito.mjs /tmp/cf /tmp/cf/plano.pdf
```
