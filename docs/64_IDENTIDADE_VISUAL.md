# 64. Identidade visual do jogo (proposta)

Pedido do dono em 31/12/2026: um design único para todos os elementos do jogo, que pareça personalizado e feito à mão em cada interface, interação e ação, usando o Figma e o Claude Design. **Por agora é só um protótipo. Nada mudou no aplicativo.**

- Protótipo para tocar em tela cheia: [página](https://claude.ai/artifact/2AmZGpPkXxMdRwocgTi568)
- O mesmo, em pranchas para editar: [Claude Design](https://claude.ai/artifact/DpuqSSaRFSatSEufmYiPxr)
- Telas e peças em camadas editáveis: [Figma](https://www.figma.com/design/xk3fYgW2lqHPRY6yQXVbWO)
- Fonte: `scripts/prototipos/identidade/`

![Telas](assets/identidade/telas.jpg)
![Peças](assets/identidade/pecas.jpg)

## 00. Quarta rodada: os três escolhidos, em todas as telas (31/12/2026)

O dono ficou com o **11 (Cidade aberta)**, o **12 (Noite acesa)** e o **19 (Caminho do dia)** e pediu uma versão das telas atuais nesses três, para validar. Continua protótipo: nada mudou no aplicativo.

- Para tocar e comparar no celular: [o jogo nos estilos 11, 12 e 19](https://claude.ai/artifact/YSP25miXuttTYt2HHv1Ecn). Os botões do alto trocam o estilo na mesma tela, e "Hoje" mostra o visual atual. As setas passam pelas telas e o nome da tela abre a lista.
- São 58 telas e a folha Mais: entrada, Início, publicação, comentários e avisos; Mundo, bairro, porto, aeroporto e recursos; a empresa (cinco abas); jogos e cinco partidas (Quiz, Despacho, Memória, Obras e Feira); Conflito e o Quartel; Governo, projetos e justiça; Cidadão, perfil, carteira, carreiras, medalhas e esquadrão.
- Cada área ganhou uma paisagem própria em 3D, com os prédios do jogo (`VISTAS` e `PARADAS`, em `cenas3d.ts`). As telas começam até 100 pontos mais abaixo por causa dela; ela rola junto com o conteúdo.
- Fora da prova: as outras partidas, a ronda do Infiltrados e as telas de administração. O mapa e os jogos em 3D são fotos, sem movimento.

![Estilos 11, 12 e 19](assets/identidade/tres-estilos-telas-atuais.jpg)

Nossa recomendação: a **Cidade aberta** de dia e a **Noite acesa** como o mesmo jogo à noite, porque as duas usam a mesma cidade. Falta o dono decidir.

## 0. Terceira rodada: dez estilos nas telas reais (31/12/2026)

O dono não gostou muito dos dez primeiros e pediu mais dez. Depois pediu que fossem aplicados **nas telas atuais**, porque nas provas anteriores as funções pareciam diferentes. **Aqui as telas são as do jogo de hoje**, copiadas dele rodando com dados de exemplo. Só o visual muda: botões, textos e ordem são os mesmos.

- Para tocar e comparar no celular: [página dos estilos 11 a 20](https://claude.ai/artifact/8CQ63nnfjoRHf1a1Jwijuu). O botão "Como é hoje" mostra a mesma tela no visual atual.
- Telas na prova: Início, Plano do dia, Jogos, Nosso bairro e a obra, Mundo (com o menu da cidade, a Escola e o terreno), Conflito, Governo (seis abas), Cidadão, Carteira, Carreiras, Chamados, Medalhas e a folha Mais.
- Fora da prova: as partidas dos mini jogos, Infiltrados, empresas, criação de post e telas de administração. O mapa é uma foto da cidade em 3D, sem movimento.

![Estilos 11 a 20](assets/identidade/dez-estilos-telas-reais.jpg)

| Nº | Estilo | Ideia |
| -- | ------ | ----- |
| 11 | Cidade aberta | A cidade de dia no alto das telas, com botões grandes e redondos. |
| 12 | Noite acesa | A cidade à noite. A luz amarela mostra onde tocar. |
| 13 | Horizonte | Fim de tarde na tela inteira, letras grandes e quase nenhuma caixa. |
| 14 | Vitrine | Fundo pastel que muda de cor em cada tela, com muito espaço. |
| 15 | Baralho da nação | Tudo vira carta, com moldura branca e fundo facetado. |
| 16 | Quadrinhos | Página de gibi, com contorno preto e a cidade desenhada. |
| 17 | Blocos de cor | Blocos de cores fortes e letras enormes. |
| 18 | Seu gabinete | Mesa de madeira, fichas de papel e a janela no alto. |
| 19 | Caminho do dia | Clima de jogo de fases, com botões macios. |
| 20 | Arena | Roxo e amarelo, peças inclinadas e o personagem no alto. |

Nossa recomendação: a **Cidade aberta** (11). O dono ficou com o 11, o 12 e o 19.

Como refazer, em `scripts/prototipos/identidade3d/`: `pecas3d.mjs` com `cenas` gera as paisagens; `capta-telas.mjs` copia as telas do jogo local; `fotos-telas.py` prepara as imagens; `vestes.mjs` guarda o visual de cada estilo, só em CSS sobre as classes do app; `pagina2.mjs` monta a página (três estilos por padrão; `ESTILOS` escolhe outros).

## 0.1. Segunda rodada: dez estilos low poly (31/12/2026)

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

Nossa recomendação: a **Maquete** como base, com a ideia da **Planta** para o que ainda falta fazer. **Resposta do dono: não gostou muito; pediu mais dez.**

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
