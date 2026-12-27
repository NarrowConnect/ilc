# 43 — Jogos de carreira

Dois jogos para cada carreira, liberados ao entrar nela. São as duas levas do plano do [doc 41, seção 8](41_PLANO_NOVOS_MINI_JOGOS.md). A base (casca, peças 3D, níveis e conferência) é a mesma do [doc 42](42_ESTRUTURA_NOVOS_MINI_JOGOS.md).

![As seis telas da primeira leva](assets/jogos-de-carreira/telas.jpg)

![As seis telas da segunda leva](assets/jogos-de-carreira/telas-2.jpg)

## 1. Os jogos

| Carreira | Jogo (código) | O que se faz | Tempo | Prédio |
| --- | --- | --- | --- | --- |
| Cientista | Dados da Nação (`dados`) | Achar a barra que não bate com a tabela, a que foge do padrão ou a maior queda, em 6 gráficos | 90 s | Laboratório |
| Engenheiro | Rede da Cidade (`rede`) | Girar os canos até a água chegar às 3 casas, sem vazar | 90 s | Universidade |
| Industrial | Carga Encaixada (`bau`) | Girar e arrastar caixas até encher o baú; nada em cima das frágeis | 90 s | Fábrica |
| Economista | Preço Justo (`preco`) | Escolher o preço do pão em 7 dias, olhando tempo, estoque e vizinhos | 3 min | Mercado |
| Jurista | Contradição (`contradicao`) | Achar, em 5 depoimentos, a frase que não bate com as provas | 2 min | Tribunal |
| Militar | Campo Seguro (`campo`) | Abrir um caminho para os civis usando os números; 3 erros encerram | 2 min | Academia |
| Cientista | Mistura Certa (`mistura`) | Descobrir a ordem de 4 frascos em 8 testes; as luzes dizem quantos estão certos | 200 s | Laboratório |
| Engenheiro | Ponte Firme (`ponte`), deitado | Escolher a grossura das 15 vigas com material limitado e mandar o caminhão, em 3 testes | 200 s | Universidade |
| Industrial | Linha de Montagem (`linha`) | Deslizar para fora as peças com defeito, com a esteira acelerando | 60 s | Fábrica |
| Economista | Mesa do Banco (`banco`) | Em 8 rodadas, manter inflação de 2% a 5% e emprego acima de 93% | 165 s | Banco Central |
| Jurista | Acordo na Mesa (`acordo`) | Achar, em 6 propostas, a saída que os dois vizinhos aceitam | 150 s | Tribunal |
| Militar | Vigia do Radar (`radar`) | Identificar 10 contatos por senha, rota e velocidade | 60 s | Academia |
| Polícia | Siga as Pistas (`pistas`) | Cruzar três pistas e tocar no lugar certo do mapa, em 3 casos | 75 s | Delegacia |
| Polícia | Trânsito Livre (`transito`) | Abrir e fechar as quatro ruas do cruzamento e dar passagem à ambulância | 60 s | Delegacia |
| Bombeiros | Água na Fumaça (`fumaca`) | Molhar as janelas com fumaça antes que ela se espalhe | 65 s | Corpo de Bombeiros |
| Bombeiros | Vistoria Segura (`vistoria`) | Achar os quatro riscos da cena, sem tocar no que está certo | 60 s | Corpo de Bombeiros |

O que muda com o nível:

- **Mistura Certa:** 5 cores, depois 6, depois 6 com repetição.
- **Ponte Firme:** mais vigas com ferrugem, arcos irregulares e menos folga de material.
- **Linha de Montagem:** esteira mais rápida e novos defeitos (dente quebrado, ferrugem, sem furo).
- **Mesa do Banco:** notícias mais fortes.
- **Acordo na Mesa:** 4, 3 e 2 saídas aceitas, entre 27.
- **Vigia do Radar:** no nível 3, a altura também conta.

## 2. Quem joga

- Só quem tem a carreira ativa. O servidor recusa os demais (`CAREER_NOT_MEMBER`), qualquer que seja a tela.
- Ao entrar na carreira, abre a janela **Você liberou…**, com **Jogar**.
- Quem está fora vê o jogo com cadeado em **Jogos** e, no prédio, o motivo e o caminho.
- Com licença, o jogo fecha; o nível conquistado volta com o retorno.
- Atalhos: cartão da carreira, missão, prédio no Mundo, lista de Jogos e, nos dois do Militar, os Serviços do Conflito.

## 3. O que rende

- **XP, nunca Đ por partida.** A primeira partida do dia com nota de 60 ou mais dá `xp.career_game` (20, ilustrativo), dentro do teto diário de XP de trabalho. Vale para cada um dos dois jogos: até 40 por dia. Depois é treino.
- **Cumpre a missão própria da carreira.** O Đ da missão é o de sempre, com o mesmo limite; o XP não se repete, porque já veio com o jogo.
- **No Militar, nada muda na guerra.**

## 4. Dificuldade medida

Nota média de 100 partidas automáticas por nível: quem joga com atenção / quem joga distraído. É um robô, não gente: serve para comparar níveis.

| Jogo | Nível 1 | Nível 2 | Nível 3 |
| --- | --- | --- | --- |
| Dados da Nação | 96 / 49 | 96 / 48 | 96 / 44 |
| Rede da Cidade | 100 / 42 | 100 / 36 | 100 / 29 |
| Carga Encaixada | 81 / 64 | 94 / 65 | 93 / 66 |
| Preço Justo | 80 / 55 | 81 / 49 | 81 / 48 |
| Contradição | 96 / 54 | 97 / 54 | 96 / 48 |
| Campo Seguro | 96 / 48 | 94 / 37 | 93 / 31 |
| Mistura Certa | 97 / 74 | 97 / 68 | 92 / 52 |
| Ponte Firme | 84 / 67 | 84 / 65 | 84 / 63 |
| Linha de Montagem | 96 / 45 | 96 / 39 | 96 / 32 |
| Mesa do Banco | 95 / 63 | 93 / 62 | 93 / 56 |
| Acordo na Mesa | 99 / 69 | 99 / 64 | 96 / 57 |
| Vigia do Radar | 95 / 53 | 95 / 53 | 95 / 53 |

A Carga Encaixada é a mais tolerante: mesmo distraído, o robô passa de 60 na média. Ponte Firme e, no nível 1, Mistura Certa também toleram distração: nelas, até o robô distraído aproveita parte do que cada teste mostra.

Para medir de novo, em `packages/shared`: `ARCADE_TABLE=1 pnpm exec vitest run --silent=false src/arcade`.

## 5. Onde está

- Regras: `packages/shared/src/arcade/<código>.ts`; a lista é `CAREER_GAMES`, em `index.ts`.
- Servidor: `packages/core/src/arcade.ts` (acesso, XP) e `careers.ts` (missão).
- Telas: `apps/web/src/arcade/Dados`, `Rede`, `Bau`, `Preco`, `Contradicao`, `Campo`, `Mistura`, `Ponte`, `Linha`, `Banco`, `Acordo` e `Radar` (`.tsx`).
- `Scene3D.fit()` enquadra a cena entre a faixa do alto e os botões de baixo em qualquer celular.
- O interruptor é o mesmo dos jogos abertos: `arcade.open`.

## 6. Decisões tomadas na entrega (o dono pode mudar)

- **Contradição tem 5 depoimentos**, não 3, para um erro só não derrubar a nota.
- **Os números de Dados da Nação são de exercício**, e as instruções dizem isso. Usar dados reais do jogo fica para depois.
- **Preço Justo é uma simulação** e não toca no Mercado Nacional nem na carteira.
- **Campo Seguro fica na Academia** no Mundo, e também no Conflito. Todo campo se resolve por lógica, sem chute, e a mina é neutralizada pela equipe: ninguém se fere.
- **Dois erros no Campo Seguro dão nota 50**, abaixo do mínimo; dá para tentar de novo no mesmo dia.
- **Ponte Firme usa forças de verdade:** o equilíbrio de cada nó da treliça. Viga apertada aguenta menos que viga puxada, e a enferrujada aguenta metade. Quando uma cede, o caminhão volta de ré.
- **Vigia do Radar não diz se o contato está no corredor:** isso se lê na tela. Não há disparo.
- **Mesa do Banco é uma simulação** e não toca na economia do jogo. Todo cenário sorteado tem saída boa lendo uma notícia de cada vez.
- **A Ponte Firme conta teste gasto e material sobrando:** cada teste além do primeiro tira 8 pontos.
- **Cada cor da Mistura Certa tem um símbolo**, para ninguém depender só da cor.
- **As respostas ficam no celular** para o jogo reagir na hora (minas, provas, gráficos, fórmula, limites do acordo). Quem inspecionar o aplicativo pode vê-las; como o ganho é de 20 XP por dia em cada jogo, o risco é aceitável.

## 7. O que falta

- Teste em celular de verdade: as partidas foram conferidas num navegador, em 360 × 640 e 390 × 844.
