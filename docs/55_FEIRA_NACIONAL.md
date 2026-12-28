# 55 — Feira Nacional: mapa de 40 fases

Pedido do dono em 27/12/2026: deixar a Feira mais perto do ritmo dos jogos de juntar três que as pessoas já conhecem. Nome, arte, sons e fases são nossos.

![Mapa, fase, partida e resultado](assets/feira/telas.jpg)

## 1. Decisões do dono (27/12/2026)

| Assunto | Escolha |
| --- | --- |
| Fases | Mapa com 40, com estrelas, objetivos variados e obstáculos |
| Ao perder | Tenta de novo à vontade, sem vidas e sem espera |
| Ajudas | Só se ganham jogando; não se compram com Đ |
| Comparação | Posição entre quem a pessoa segue, sem prêmio |
| Nota | Cumprir tudo vale 100%, mesmo na última jogada |
| Peças | Carrinho vertical, e duas especiais iguais combinam entre si |
| Depois da fase 40 | Dá para recomeçar o mapa e manter as ajudas |

O prêmio em Đ não mudou: até Đ20 por partida, dentro das cinco pagas do dia que a Feira divide com os outros mini jogos. Como vencer agora vale sempre 100, quem vence recebe os Đ20 inteiros.

## 2. Peças especiais

| Como se faz | Peça | Efeito |
| --- | --- | --- |
| 4 em linha, deslizando para o lado | Carrinho de linha | Limpa a linha |
| 4 em linha, deslizando para cima ou para baixo | Carrinho de coluna | Limpa a coluna |
| L ou T | Cesta | Recolhe em volta, 3 por 3 |
| 5 em linha | Promoção | Trocada com um produto, recolhe todos os iguais |

**Trocando duas especiais, sem precisar juntar três:** dois carrinhos limpam linha e coluna; carrinho com cesta, três linhas e três colunas; duas cestas, 5 por 5; promoção com carrinho ou cesta transforma todos os iguais e dispara; duas promoções limpam tudo.

**Feirão:** ao cumprir os objetivos, cada jogada que sobrou vira um carrinho e tudo dispara. Os pontos daí contam para as estrelas.

## 3. Obstáculos e objetivos

- **Poeira:** sai quando a peça de cima é recolhida. A clara tem duas camadas.
- **Caixote:** quebra com um grupo ao lado ou com uma especial, em até três batidas.
- **Rede:** o produto preso não anda; juntar com ele solta.
- **Formigas:** saem como os caixotes. Se nenhuma sai na jogada, tomam mais uma casa.
- **Encomenda:** precisa chegar ao fim da coluna.
- **Objetivos:** recolher produtos, limpar poeira, quebrar caixotes, tirar formigas, entregar encomendas ou fazer pontos.

As peças caem passando por cima de buracos, caixotes e redes, que ficam no lugar.

## 4. Estrelas, ajudas e volta no mapa

- **Estrelas:** vencer dá uma; a segunda e a terceira dependem dos pontos da fase.
- **Ajudas:** martelo, mais 5 jogadas e mistura. Cada pessoa começa com uma de cada. Ganha uma na primeira vez que faz 3 estrelas numa fase, e uma de cada ao vencer pela primeira vez as fases 5, 10, 15 e assim por diante. Cada uma vale uma vez por partida e só é descontada quando a partida termina.
- **Recomeçar:** abre depois da fase 40. As estrelas começam de novo, e as ajudas e os recordes de pontos ficam. As ajudas podem ser ganhas outra vez.
- **Quem já jogava** começa na fase 1: os três níveis antigos não viram fases.

## 5. Onde está

| Parte | Onde |
| --- | --- |
| Regras, iguais na tela e no servidor | `packages/shared/src/arcade/feira.ts` |
| As 40 fases, desenhadas em letras | `packages/shared/src/arcade/feira-phases.ts` |
| Progresso, ajudas, posição e recomeço | `packages/core/src/feira.ts` |
| Tabelas `feira_players` e `feira_phases` | migration `0060_feira_fases` |
| Rotas `GET /feira`, `GET /feira/phases/:n/ranking`, `POST /feira/restart` | `apps/api/src/routes/activities.ts` |
| Partida | `apps/web/src/arcade/Feira.tsx` |
| Mapa, janela da fase e resultado | `apps/web/src/screens/FeiraMap.tsx` |
| Desenho das peças | `scripts/prototipos/feira-pecas.mjs`, que grava em `apps/web/src/art/feira` |

- O aparelho envia só os toques: `[casa, direção]`, ou `[casa, 2 + ajuda]`. O servidor refaz a partida, dá a nota e desconta as ajudas.
- A fase escolhida vai em `level` ao abrir a partida, e o servidor recusa fase fechada.
- A lista de posições nunca mostra os pontos dos outros.
- **Jogo com fases:** `ArcadeGame.phases`. Nele, `level` é a fase.

## 6. Dificuldade medida

Vitórias do jogador automático em 50 partidas por fase, atento / médio / distraído:

| Fases | Atento | Médio | Distraído |
| --- | --- | --- | --- |
| 1 a 10 | 100% | 91% | 28% |
| 11 a 20 | 97% | 82% | 15% |
| 21 a 30 | 94% | 68% | 6% |
| 31 a 40 | 92% | 58% | 6% |

A média esconde fases mais duras: a mais difícil para o atento é a 40, com 70%. **O jogador automático não é uma pessoa.** Os números finais saem do uso de verdade; jogadas e pedidos se ajustam em `feira-phases.ts`, o que pede novo deploy.

Para medir de novo, em `packages/shared`: `FEIRA_TABLE=1 pnpm exec vitest run --silent=false src/arcade/feira.test.ts`.
