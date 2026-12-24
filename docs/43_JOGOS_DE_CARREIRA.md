# 43 — Jogos de carreira

Um jogo para cada carreira, liberado ao entrar nela. É a primeira leva do plano do [doc 41, seção 8](41_PLANO_NOVOS_MINI_JOGOS.md). A base (casca, peças 3D, níveis e conferência) é a mesma do [doc 42](42_ESTRUTURA_NOVOS_MINI_JOGOS.md).

![As seis telas](assets/jogos-de-carreira/telas.jpg)

## 1. Os seis jogos

| Carreira | Jogo (código) | O que se faz | Tempo | Prédio |
| --- | --- | --- | --- | --- |
| Cientista | Dados da Nação (`dados`) | Achar a barra que não bate com a tabela, a que foge do padrão ou a maior queda, em 6 gráficos | 90 s | Laboratório |
| Engenheiro | Rede da Cidade (`rede`) | Girar os canos até a água chegar às 3 casas, sem vazar | 90 s | Universidade |
| Industrial | Carga Encaixada (`bau`) | Girar e arrastar caixas até encher o baú; nada em cima das frágeis | 90 s | Fábrica |
| Economista | Preço Justo (`preco`) | Escolher o preço do pão em 7 dias, olhando tempo, estoque e vizinhos | 3 min | Mercado |
| Jurista | Contradição (`contradicao`) | Achar, em 5 depoimentos, a frase que não bate com as provas | 2 min | Tribunal |
| Militar | Campo Seguro (`campo`) | Abrir um caminho para os civis usando os números; 3 erros encerram | 2 min | Academia |

## 2. Quem joga

- Só quem tem a carreira ativa. O servidor recusa os demais (`CAREER_NOT_MEMBER`), qualquer que seja a tela.
- Ao entrar na carreira, abre a janela **Você liberou…**, com **Jogar**.
- Quem está fora vê o jogo com cadeado em **Jogos** e, no prédio, o motivo e o caminho.
- Com licença, o jogo fecha; o nível conquistado volta com o retorno.
- Atalhos: cartão da carreira, missão, prédio no Mundo, lista de Jogos e, no Campo Seguro, os Serviços do Conflito.

## 3. O que rende

- **XP, nunca Đ por partida.** A primeira partida do dia com nota de 60 ou mais dá `xp.career_game` (20, ilustrativo), dentro do teto diário de XP de trabalho. Depois é treino.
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

A Carga Encaixada é a mais tolerante: mesmo distraído, o robô passa de 60 na média.

Para medir de novo, em `packages/shared`: `ARCADE_TABLE=1 pnpm exec vitest run --silent=false src/arcade`.

## 5. Onde está

- Regras: `packages/shared/src/arcade/<código>.ts`; a lista é `CAREER_GAMES`, em `index.ts`.
- Servidor: `packages/core/src/arcade.ts` (acesso, XP) e `careers.ts` (missão).
- Telas: `apps/web/src/arcade/Dados`, `Rede`, `Bau`, `Preco`, `Contradicao` e `Campo` (`.tsx`).
- `Scene3D.fit()` enquadra a cena entre a faixa do alto e os botões de baixo em qualquer celular.
- O interruptor é o mesmo dos jogos abertos: `arcade.open`.

## 6. Decisões tomadas na entrega (o dono pode mudar)

- **Contradição tem 5 depoimentos**, não 3, para um erro só não derrubar a nota.
- **Os números de Dados da Nação são de exercício**, e as instruções dizem isso. Usar dados reais do jogo fica para depois.
- **Preço Justo é uma simulação** e não toca no Mercado Nacional nem na carteira.
- **Campo Seguro fica na Academia** no Mundo, e também no Conflito. Todo campo se resolve por lógica, sem chute, e a mina é neutralizada pela equipe: ninguém se fere.
- **Dois erros no Campo Seguro dão nota 50**, abaixo do mínimo; dá para tentar de novo no mesmo dia.
- **As respostas ficam no celular** para o jogo reagir na hora (minas, provas, gráficos). Quem inspecionar o aplicativo pode vê-las; como o ganho é de 20 XP por dia, o risco é aceitável.

## 7. O que falta

- Segunda leva: Mistura Certa, Ponte Firme, Linha de Montagem, Mesa do Banco, Acordo na Mesa e Vigia do Radar. Até lá aparecem como "Em breve" no cartão da carreira.
- Teste em celular de verdade: as partidas foram conferidas num navegador, em 360 × 640 e 390 × 844.
