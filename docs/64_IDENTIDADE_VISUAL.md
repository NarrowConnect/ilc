# 64. Identidade visual do jogo (proposta)

Pedido do dono em 31/12/2026: um design único para todos os elementos do jogo, que pareça personalizado e feito à mão em cada interface, interação e ação, usando o Figma e o Claude Design. **Por agora é só um protótipo. Nada mudou no aplicativo.**

- Protótipo para tocar em tela cheia: [página](https://claude.ai/artifact/2AmZGpPkXxMdRwocgTi568)
- O mesmo, em pranchas para editar: [Claude Design](https://claude.ai/artifact/DpuqSSaRFSatSEufmYiPxr)
- Telas e peças em camadas editáveis: [Figma](https://www.figma.com/design/xk3fYgW2lqHPRY6yQXVbWO)
- Fonte: `scripts/prototipos/identidade/`

![Telas](assets/identidade/telas.jpg)
![Peças](assets/identidade/pecas.jpg)

## 0. Segunda rodada: dez estilos low poly (31/12/2026)

O dono achou a proposta de papel **muito longe do low poly** do mapa e pediu dez estilos que combinem, para escolher. **As seções 1 a 4 valem só para a proposta de papel, que ele recusou.**

- Para tocar e comparar no celular: [página dos dez estilos](https://claude.ai/artifact/3pfTGL5pR6AYmdmNrw5QjT)
- Fonte: `scripts/prototipos/identidade3d/` (`pecas3d.mjs` fotografa as peças com os modelos, as cores e a luz do Mundo; `estilos.mjs` desenha cada estilo; `pagina.mjs` monta a página).

![Dez estilos](assets/identidade/dez-estilos.jpg)

| Nº | Estilo | Ideia | Ponto forte |
| -- | ------ | ----- | ----------- |
| 1 | Maquete | As telas são blocos da mesma cidade, com espessura e sombra. | É a que mais parece uma continuação do mapa. |
| 2 | Ilhas no céu | Cada parte do jogo é uma ilha que flutua, com as informações em volta. | Leve, com muito céu e espaço livre. |
| 3 | Pedra lapidada | Botões e cartões são joias facetadas que brilham quando você toca. | O mais chamativo para prêmio e conquista. |
| 4 | Origami | Tudo é papel dobrado. As telas desdobram e as casas nascem de uma dobra. | O mais delicado, com jeito de feito à mão. |
| 5 | Tabuleiro | O jogo vira um tabuleiro de madeira, com peças pintadas e um caminho a seguir. | As regras ficam fáceis de entender. O dia é uma trilha. |
| 6 | Blocos de encaixe | Tudo é brinquedo de montar. Cada toque encaixa uma peça com um estalo. | O mais divertido, ótimo para obra e construção. |
| 7 | Azulejo de Brasília | Painéis de azulejo em azul, branco e amarelo, com prédios em poucas cores. | O mais brasileiro e o mais diferente de outros jogos. |
| 8 | Planta que ganha vida | O que falta fazer é só um desenho técnico. O que você conclui ganha cor e volume. | Mostra o progresso sem precisar de texto. |
| 9 | Medalha esmaltada | Metal dourado em relevo e esmalte, sobre o fundo escuro. | O mais perto do visual de hoje. É a mudança mais suave. |
| 10 | Vidro sobre a cidade | A cidade fica sempre à vista, e as telas são lâminas de vidro por cima. | O mapa vira a estrela de todas as telas. |

Nossa recomendação: a **Maquete** como base, com a ideia da **Planta** para o que ainda falta fazer. Falta o dono escolher.

## 1. A ideia

O jogo vira a mesa de trabalho de uma repartição da Nação. Tudo é papel, carimbo, selo, tijolo e pasta de arquivo. **Cada ação deixa uma marca** no papel.

| Ação                | O que acontece na tela                                       |
| ------------------- | ------------------------------------------------------------ |
| Terminar uma tarefa | O selo recebe o carimbo do correio                           |
| Trabalhar na obra   | Um tijolo cai e assenta; o último ganha o carimbo ENTREGUE   |
| Votar               | O X é riscado a caneta e a cédula entra na urna              |
| Bater ponto         | O cartão é furado                                            |
| Abrir uma ordem     | O lacre de cera quebra e a carta sai do envelope             |
| Acertar ou errar    | O carimbo desce no papel; acerto solta papel picado          |
| Receber um aviso    | Um telegrama cai do alto                                     |
| Errar num campo     | Um círculo a lápis vermelho em volta do campo                |

## 2. Regras visuais da proposta

1. **Uma cor de papel por área:** Início branco, Mundo verde, Conflito tijolo, Governo azul, Cidadão rosa e Mais amarelo.
2. **Bordas cortadas à tesoura:** cada papel tem um corte próprio, feito em código.
3. **Ícones próprios:** 24, com a cor impressa um pouco fora do traço. Substituem os Lucide.
4. **Letras:** Londrina Solid nos títulos e botões, Archivo nos textos e Courier Prime nos registros. As três têm licença livre.
5. **Dourado segue só na ação principal**, como no [doc 35](35_LAYOUT_REFINADO.md).
6. **Leve:** desenho em vetor e movimento só de posição e transparência, sem desfoque nem textura em imagem. Com "reduzir movimento" ligado, tudo aparece parado.

## 3. O que mudaria no doc 35

O fundo passa de quase preto para azul, os cartões ficam claros, os ícones deixam de ser Lucide e entram duas famílias de letra. Só vale se o dono aprovar.

## 4. Pendente

- O dono dizer se a direção serve.
- Medir num celular fraco: ainda não foi feito.
- Cobrir as telas que o protótipo não mostra e decidir a ordem da troca no aplicativo.
- O Conflito daqui é só exemplo; o plano dele é outro (doc 59) e espera respostas.
