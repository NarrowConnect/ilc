# 63 — Cinco níveis e regras novas dos mini jogos

O dono pediu, em 30/12/2026, analisar e melhorar jogo por jogo. Ele avaliou um protótipo jogável, pediu mudanças e aprovou o resultado em 31/12/2026. Este documento vale mais que os docs 10, 42, 43 e 57 onde houver diferença.

![Telas dos jogos mudados](assets/melhoria-dos-jogos/telas.jpg)

## 1. Níveis

- **Cinco níveis** em 28 jogos em 3D, no Despacho e na Memória. A Feira e os Balões seguem com as 40 fases (docs [55](55_FEIRA_NACIONAL.md) e [56](56_BALOES_DA_PRACA.md)). Os quizzes não têm nível.
- **Abre o seguinte** quem faz 80 ou mais no nível.
- **A pessoa escolhe** entre os níveis já abertos. Antes, jogava sempre o mais alto.
- **Volta de nível:** três derrotas seguidas (nota abaixo de 60) no nível fazem o jogo oferecer o anterior (`offerLevel`, `ARCADE_FALL`). Nada que já abriu se fecha.
- **Estrelas** saem da melhor nota em cada nível.
- **Prêmio igual:** Đ20 × nota, com nota de 60 ou mais, nas mesmas cinco partidas pagas do dia. Os jogos de carreira seguem só com XP.
- **Chamados da cidade** vão até o nível 3, porque quem atende não escolheu o jogo.

## 2. O que há de novo nos níveis 4 e 5

| Jogo | Regra nova |
| --- | --- |
| Posto de Fronteira | O selo do passaporte precisa ser igual ao selo do dia, e ele troca no meio do turno. |
| Mestre de Obras | O prédio já começa mais estreito. |
| Entrega do Diário | O percurso é mais longo e mais rápido. |
| Rota da Carga | A carga pode ser de ovos, a mais frágil de todas. |
| Siga as Pistas | Há pistas novas: “na diagonal” e “a duas casas”. |
| Trânsito Livre | Os ônibus demoram mais para passar e valem por três carros. |
| Água na Fumaça | O fogo cresce mais depressa e aparece em mais janelas. |
| Vistoria Segura | Há mais riscos, e cada toque errado tira 20 pontos. |
| Coleta Nacional | As ruas com placa azul são de mão única. |
| Separação Certa | As lixeiras trocam de lugar a cada oito itens. |
| Plantão Médico | Na mesma pressa, criança, pessoa idosa e gestante passam na frente de quem espera. |
| Raio-X | Em algumas imagens não há fratura, e são duas tentativas. |
| Linha do Bairro | As ruas com placa azul são de mão única. |
| Ponto a Ponto | Chove, e o ônibus demora mais para parar. |
| Siga a Indicação | O passageiro pode pedir a terceira esquina, e o táxi anda mais rápido. |
| Troco Certo | Uma nota ou moeda acabou na gaveta: monte o troco com as outras. |
| Dados da Nação | A pergunta pode ser o dia em que o valor mais subiu. |
| Rede da Cidade | A rede é maior. |
| Carga Encaixada | O baú é maior, com três caixas frágeis. |
| Preço Justo | Pão que sobra custa dinheiro. |
| Contradição | Um dos depoimentos é todo verdadeiro. Nele, toque em “Tudo bate”. |
| Campo Seguro | O terreno tem mais minas. |
| Mistura Certa | Você tem menos testes. |
| Ponte Firme | Há mais vigas com ferrugem e menos material. |
| Linha de Montagem | Aparecem peças amassadas, e a esteira corre mais. |
| Mesa do Banco | As notícias mexem mais com os preços e com o emprego. |
| Acordo na Mesa | Só uma proposta serve aos dois. |
| Vigia do Radar | São mais contatos, e a senha troca no meio do turno. |
| Despacho | Uma terceira resposta: "Falta documento" |
| Memória | De tempos em tempos, duas cartas fechadas trocam de lugar |

## 3. Quizzes

- **Sem repetir:** o sorteio deixa de fora as perguntas das últimas partidas da pessoa, até 70% do banco (`packages/core/src/seen.ts`). Vale para o Quiz Diário, o Constitucional, o Profissional e os casos do Despacho.
- **Quiz Diário com 100 perguntas** (eram 42).
- **Provas de ingresso e promoção** sorteiam do banco inteiro.
- **Na tela:** acertos seguidos, o assunto da pergunta e o selo "Nova para você".
- **Banco:** ao subir, a API acrescenta sozinha os itens iniciais que faltam. Não mexe no que a administração editou ou desligou.

## 4. Despacho

| Nível | Segundos por pedido | Pedidos com documento faltando |
| --- | --- | --- |
| 1 | 45 | 0 |
| 2 | 42 | 0 |
| 3 | 36 | 0 |
| 4 | 45 | Pelo menos 1 dos 5 |
| 5 | 36 | Pelo menos 2 dos 5 |

- O pedido é uma folha, e a decisão é um carimbo.
- O banco tem 38 casos (eram 22). Os de documento faltando só aparecem nos níveis 4 e 5, onde existe a terceira resposta.
- Em tela baixa, os botões ficam presos embaixo, e cada pedido abre do começo.

## 5. Memória

| Nível | Cartas | Tempo | Troca de lugar | Jogadas livres |
| --- | --- | --- | --- | --- |
| 1 | 8 | 60 s | Não | 6 |
| 2 | 12 | 75 s | Não | 9 |
| 3 | 12 | 60 s | Não | 9 |
| 4 | 16 | 90 s | A cada 5 jogadas | 14 |
| 5 | 16 | 90 s | A cada 3 jogadas | 16 |

- As cartas aparecem abertas por 1,6 segundo antes do relógio. Cada emblema tem uma cor.
- Cada jogada além das livres tira pontos: 8 com quatro pares, 4 com oito.
- As trocas saem de `memoriaSwap`, a mesma conta na tela e no servidor.
- **Falta:** imagens novas dos emblemas. O dono deixou para a próxima etapa.

## 6. Dificuldade medida

Nota média do jogador automático em 100 partidas: **atento / distraído**. É um robô, não gente: serve para comparar níveis.

| Jogo | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- |
| Posto de Fronteira | 100 / 75 | 100 / 75 | 100 / 75 | 100 / 75 | 100 / 76 |
| Mestre de Obras | 100 / 55 | 100 / 44 | 100 / 36 | 100 / 27 | 100 / 21 |
| Entrega do Diário | 91 / 86 | 90 / 67 | 89 / 49 | 89 / 41 | 89 / 37 |
| Rota da Carga | 96 / 82 | 94 / 79 | 94 / 71 | 93 / 60 | 94 / 50 |
| Siga as Pistas | 91 / 26 | 91 / 29 | 91 / 26 | 90 / 25 | 90 / 25 |
| Trânsito Livre | 100 / 41 | 100 / 33 | 100 / 29 | 100 / 30 | 98 / 25 |
| Água na Fumaça | 100 / 6 | 100 / 0 | 100 / 0 | 100 / 0 | 96 / 0 |
| Vistoria Segura | 94 / 28 | 94 / 20 | 94 / 9 | 93 / 6 | 94 / 9 |
| Coleta Nacional | 100 / 94 | 100 / 92 | 100 / 83 | 100 / 82 | 100 / 81 |
| Separação Certa | 100 / 70 | 100 / 63 | 100 / 54 | 100 / 55 | 100 / 49 |
| Plantão Médico | 93 / 50 | 93 / 50 | 92 / 42 | 92 / 42 | 92 / 41 |
| Raio-X | 95 / 46 | 92 / 46 | 89 / 46 | 89 / 38 | 88 / 38 |
| Linha do Bairro | 100 / 85 | 99 / 75 | 95 / 55 | 98 / 65 | 89 / 54 |
| Ponto a Ponto | 100 / 78 | 100 / 75 | 99 / 70 | 95 / 67 | 81 / 56 |
| Siga a Indicação | 95 / 32 | 93 / 27 | 95 / 34 | 94 / 30 | 94 / 24 |
| Troco Certo | 100 / 42 | 100 / 41 | 100 / 38 | 100 / 33 | 100 / 31 |
| Dados da Nação | 96 / 49 | 96 / 48 | 96 / 44 | 96 / 44 | 97 / 44 |
| Rede da Cidade | 100 / 42 | 100 / 36 | 100 / 29 | 100 / 22 | 100 / 20 |
| Carga Encaixada | 81 / 64 | 94 / 65 | 93 / 66 | 91 / 62 | 93 / 67 |
| Preço Justo | 86 / 67 | 86 / 62 | 86 / 62 | 85 / 57 | 83 / 53 |
| Contradição | 96 / 54 | 97 / 54 | 96 / 48 | 96 / 45 | 97 / 48 |
| Campo Seguro | 96 / 48 | 94 / 37 | 93 / 31 | 93 / 30 | 92 / 26 |
| Mistura Certa | 96 / 92 | 95 / 90 | 87 / 69 | 86 / 65 | 86 / 65 |
| Ponte Firme | 88 / 78 | 88 / 79 | 88 / 80 | 88 / 79 | 88 / 78 |
| Linha de Montagem | 96 / 45 | 96 / 39 | 96 / 32 | 96 / 29 | 96 / 24 |
| Mesa do Banco | 95 / 63 | 93 / 62 | 93 / 56 | 92 / 58 | 92 / 58 |
| Acordo na Mesa | 99 / 69 | 99 / 64 | 96 / 57 | 89 / 47 | 89 / 46 |
| Vigia do Radar | 95 / 53 | 95 / 53 | 95 / 53 | 96 / 55 | 96 / 53 |

Coleta, Ponte Firme e Mistura Certa perdoam muito a distração do robô. São os primeiros a rever se as pessoas acharem fácil.

Para medir de novo, em `packages/shared`: `ARCADE_TABLE=1 pnpm exec vitest run --silent=false src/arcade`.

## 7. Implantar

Ligue a manutenção antes: partida aberta na versão antiga guarda um formato que a nova não lê. Ordem: `ilc-api`, `ilc-worker`, `ilc`. Sem migration e sem APK novo.

## 8. Escolhas nossas, que o dono pode mudar

- A pessoa escolhe o nível.
- Despacho e Memória começam no nível 1 para todos.
- A volta de nível vale para todos os jogos, com três derrotas.
- Os Chamados param no nível 3.

O protótipo é montado por `scripts/prototipos/melhorias.mjs`.
