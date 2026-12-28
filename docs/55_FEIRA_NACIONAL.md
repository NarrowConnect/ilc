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

**Feirão:** ao cumprir os objetivos, cada jogada que sobrou vira um carrinho e tudo dispara. Os pontos daí contam para as estrelas, e a tela diz quantas jogadas sobraram e quanto o Feirão rendeu. Na simulação ele rende mais que seguir jogando em 6 de cada 10 vitórias.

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
| Progresso, tabelas, rotas e mapa | Divididos com os Balões da Praça ([doc 56](56_BALOES_DA_PRACA.md), seção 6) |
| Partida | `apps/web/src/arcade/Feira.tsx` |
| Desenho das peças | `scripts/prototipos/feira-pecas.mjs`, que grava em `apps/web/src/art/feira` |

- O aparelho envia só os toques: `[casa, direção]`, ou `[casa, 2 + ajuda]`. O servidor refaz a partida, dá a nota e desconta as ajudas.
- A fase escolhida vai em `level` ao abrir a partida, e o servidor recusa fase fechada.
- A lista de posições nunca mostra os pontos dos outros.
- **Jogo com fases:** `ArcadeGame.phases`. Nele, `level` é a fase.

## 6. Dificuldade medida

**Ajuste de 28/12/2026:** o dono achou os pontos das primeiras fases altos demais, e estavam. Eles tinham saído de um jogador automático que calcula todas as trocas. Agora a medida é uma pessoa simulada, que olha de 2 a 4 trocas por jogada e fica com a melhor.

| O que mudou | Antes | Depois |
| --- | --- | --- |
| Fase 1: 2ª e 3ª estrela | 5.900 e 9.200 | 2.800 e 3.900 |
| Fase 2 | 6.900 e 10.700 | 3.500 e 4.700 |
| Fase 5 | 5.300 e 7.400 | 3.400 e 4.400 |
| Fase 10 | 6.700 e 9.800 | 3.500 e 5.000 |
| Pedidos das fases 1 a 10 | Fase 1: 26 trigos | Cerca de 20% menores (fase 1: 20 trigos) |
| Jogadas das fases 8 e 10 | 20 e 16 | 22 e 18 |

Nas outras fases só os pontos das estrelas baixaram, cada vez menos conforme o mapa avança. Nenhum subiu.

Resultado em 50 partidas simuladas por fase, sem usar ajudas:

| Fases | Não vence | 1 estrela | 2 estrelas | 3 estrelas |
| --- | --- | --- | --- | --- |
| 1 a 10 | 15% | 10% | 28% | 47% |
| 11 a 20 | 41% | 12% | 20% | 27% |
| 21 a 30 | 54% | 12% | 16% | 19% |
| 31 a 40 | 65% | 11% | 13% | 10% |

As mais duras são a 36 e a 39, com 84% de derrotas na simulação. **A simulação não é uma pessoa.** Os números finais saem do uso de verdade e se ajustam em `feira-phases.ts`, o que pede novo deploy.

**Quem já jogou** recebe as estrelas que os pontos guardados já valem, e a ajuda de cada fase que passou a ter três (migration `0062_feira_estrelas`). Baixar os pontos de novo pede outra migration igual; subir não tira estrela de ninguém.

Para medir de novo, em `packages/shared`: `FEIRA_TABLE=1 pnpm exec vitest run --silent=false src/arcade/feira.test.ts -t mede`.
