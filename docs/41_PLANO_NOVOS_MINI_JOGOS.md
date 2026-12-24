# 41 — Plano de novos mini jogos

Pedido do dono (24/12/2026): um plano de jogos por grau de complexidade, com corrida infinita, bolhas, combinar três, empilhar blocos, aprovar passaportes e entrega de carga dirigindo um caminhão.

**Situação (24/12/2026):** o dono mandou preparar os seis jogos da seção 2. As **regras e a conferência no servidor estão prontas e testadas** ([doc 42](42_ESTRUTURA_NOVOS_MINI_JOGOS.md)); as **telas ainda não existem** e nenhum jogo aparece para o cidadão. Os jogos de carreira (seção 8) esperam. A Alpha está sem função nova até o fim da avaliação ([doc 40](40_ALPHA_1_0.md)).

**Protótipos para aprovar:** [PDF](prototipo/Novos_mini_jogos_para_aprovar.pdf) com uma imagem de cada jogo. Para refazer: `node scripts/prototipos/cenas.mjs docs/assets/mini-jogos-novos jogos` e depois `node scripts/prototipos/pdf.mjs`.

## 1. O que define o grau

Desenhar o jogo é só parte do trabalho. No nosso app o servidor decide a recompensa, então ele precisa **conferir a partida**, e isso pesa tanto quanto a tela.

| Grau  | Tela                          | Conferência no servidor                          |
| ----- | ----------------------------- | ------------------------------------------------ |
| **1** | Toque e texto, sem animação   | Compara respostas com o gabarito guardado        |
| **2** | Um movimento, uma regra       | Refaz poucos toques                              |
| **3** | Tabuleiro com várias regras   | Refaz a partida inteira, jogada a jogada         |
| **4** | Ação contínua, em tempo real  | Refaz a corrida passo a passo, com o mesmo resultado em qualquer celular |
| **5** | Direção, 3D e ligação com a economia | Tudo do grau 4, mais as regras de carga e empresas |

## 2. Os seis jogos

| Ordem | Jogo (nome provisório)      | Grau | Prédio                | Partida     | Reaproveita                             |
| ----- | --------------------------- | ---- | --------------------- | ----------- | --------------------------------------- |
| 1     | **Posto de Fronteira**      | 1    | Ministério            | 90 s        | Despacho, banco de conteúdo e admin     |
| 2     | **Mestre de Obras**         | 2    | Edifício residencial  | até errar   | Peças 3D dos prédios do Mundo           |
| 3     | **Feira Nacional**          | 3    | Mercado Nacional      | 25 jogadas  | Produtos das empresas como peças        |
| 4     | **Balões da Praça**         | 3    | Praça Cívica          | 30 balões   | Tabuleiro e efeitos da Feira            |
| 5     | **Entrega do Diário**       | 4    | Diário Oficial        | 60 a 90 s   | Cidade 3D, ruas e árvores               |
| 6     | **Rota da Carga**           | 5    | Fábrica               | 2 a 3 min   | Cidade 3D, motor da Entrega, empresas   |

A ordem vai do mais simples ao mais complexo, e cada jogo deixa pronta uma parte do seguinte.

### 2.1 Posto de Fronteira (aprovar passaportes): grau 1

- **Como joga:** chega um viajante com dois ou três documentos. A pessoa compara foto, nome, validade e motivo com a regra do dia e carimba **Aprovar** ou **Recusar**.
- **O que muda do Despacho:** lá se lê uma norma e se decide um caso. Aqui se procura o erro entre documentos, com fila e relógio.
- **Dificuldade:** no nível 1 só a validade importa; no 2 entram nome e foto; no 3 a regra muda no meio do turno.
- **Conferência:** igual à do Despacho. O erro escondido fica só no servidor.
- **Cuidado:** países fictícios e nenhum traço ligado a povo, religião ou nacionalidade real. O que reprova é sempre o documento, nunca a pessoa.

### 2.2 Mestre de Obras (empilhar blocos): grau 2

- **Como joga:** o andar balança de um lado ao outro, e um toque o solta. O que sobra para fora cai, e o próximo andar fica mais estreito.
- **Dificuldade:** a velocidade sobe; encaixe perfeito três vezes seguidas devolve largura.
- **Conferência:** o servidor recebe o momento de cada toque e recalcula a largura de todos os andares.

### 2.3 Feira Nacional (combinar três): grau 3

- **Como joga:** trocar dois produtos vizinhos para juntar três iguais (trigo, tábua, minério, aço). Quatro criam um carrinho que limpa a linha; cinco, uma promoção que recolhe um produto inteiro.
- **Objetivo:** cumprir a lista de pedidos em 25 jogadas.
- **Dificuldade:** mais tipos de produto e pedidos maiores.
- **Conferência:** o tabuleiro e as peças que caem saem do sorteio do servidor, que refaz cada troca.

### 2.4 Balões da Praça (bolhas): grau 3

- **Como joga:** mirar com o dedo e soltar um balão. Três da mesma cor estouram, e o que ficar solto cai.
- **Dificuldade:** a cada sete erros o teto desce uma linha; mais cores e mural maior.
- **Conferência:** o servidor recebe o ângulo de cada tiro e refaz o caminho e os encaixes.
- **Acessível:** cada cor tem também um símbolo, para quem não distingue cores.

### 2.5 Entrega do Diário (corrida infinita): grau 4

- **Como joga:** a pessoa corre pelas ruas da cidade entregando jornais. Deslizar troca de faixa, pula e abaixa.
- **Dificuldade:** a velocidade cresce com a distância, e os obstáculos passam a vir combinados.
- **Conferência:** as contas usam números inteiros e passos fixos, para o servidor chegar ao mesmo ponto que o celular. É a parte difícil deste grau.
- **Desempenho:** precisa rodar liso em celular fraco, com sombra e detalhe reduzidos quando faltar fôlego.

### 2.6 Rota da Carga (dirigir o caminhão): grau 5

Melhor em duas etapas, com avaliação no meio:

1. **Entrega avulsa.** Caminhão visto de cima, na horizontal, com volante e pedais na tela. Buscar a carga, seguir a rota e estacionar. Freada brusca e batida estragam parte da carga; a nota junta carga inteira e tempo. Cargas: tábua (firme), trigo (derrama) e vidro (frágil).
2. **Carga da empresa.** Entregar um lote que a própria empresa produziu. **Só com aprovação à parte**, porque mexe na economia. Sugestão: entregar bem dá um bônus pequeno e com teto, e **não dirigir nunca atrasa nem perde a mercadoria**.

## 3. Base comum (antes do segundo jogo)

- **Casca do jogo:** início, pausa, contagem, som, vibração, fim e botão voltar, no padrão das telas atuais.
- **Conferência por repetição:** as regras ficam em `packages/shared`, iguais no celular e no servidor. O celular envia só os toques; o servidor refaz e dá a nota.
- **Sem conexão no meio:** a partida termina no aparelho e envia o resultado dentro do prazo da sessão.
- **Ferramenta de teste:** um jogador automático mede se cada nível é possível e quanto rende, como já fazemos no Infiltrados.

**Limite conhecido:** refazer a partida prova que ela seguiu as regras, não que foi uma pessoa quem jogou. Quem limita um robô é o tempo mínimo, o número de partidas pagas e o teto diário.

## 4. Recompensa sugerida

- **Dentro do teto de Đ300 por dia.** Nenhum jogo abre uma fonte de Đ por fora.
- **As mesmas cinco partidas pagas por dia que já existem**, somando Despacho, Memória e os seis jogos. Mais jogos dão mais escolha, não mais dinheiro. A primeira ideia era somar três à parte, o que emitiria até Đ60 a mais por pessoa por dia.
- **Đ20 × nota**, com nota mínima de 60%, igual ao Despacho e à Memória. Depois disso, treino livre.
- **Primeira vitória da semana em cada jogo:** uma parcela de acelerador.
- **Sem compra de vidas, sem espera forçada e sem perda por não jogar** (limites do [doc 34](34_PLANO_FIDELIZACAO.md)).

Os números entram na Configuração, como todos os outros, e passam antes pelo simulador ([doc 19](19_SIMULADOR_ECONOMIA.md)).

## 5. O que faz voltar

- **Desafio do dia:** o mesmo tabuleiro para todos, com tabela entre quem a pessoa segue. Só posição, sem Đ.
- **Três níveis por jogo**, abertos por desempenho.
- **Recorde no story:** compartilhar o resultado como figurinha, só se a pessoa quiser.
- **Esquadrão:** uma meta semanal somada entre os membros.

## 6. Etapas

| Etapa | Entrega                                                  | Avança se                                          |
| ----- | -------------------------------------------------------- | -------------------------------------------------- |
| A     | Posto de Fronteira                                       | As pessoas jogam mais de uma vez por semana        |
| B     | Base comum + Mestre de Obras                             | Celular e servidor dão a mesma nota em todos os testes |
| C     | Feira Nacional + desafio do dia                          | A economia segue dentro do previsto no simulador   |
| D     | Balões da Praça                                          | —                                                  |
| E     | Entrega do Diário                                        | Roda liso em celular fraco de verdade              |
| F     | Rota da Carga, entrega avulsa                            | O dono decide se liga às empresas                  |

Se for para escolher só dois, a recomendação é **Posto de Fronteira** e **Mestre de Obras**: são os mais baratos de fazer, cabem em partidas curtas e combinam com o tema.

**Arte e nomes:** tudo original. Os gêneros são livres, mas nome, personagem, fase e visual de jogos existentes não entram.

## 7. Decisões do dono

| Pergunta                                   | Recomendação                                      |
| ------------------------------------------ | ------------------------------------------------- |
| Quando começar?                            | Depois da avaliação da Alpha                      |
| Por qual jogo?                             | Posto de Fronteira                                |
| Quantas partidas pagas por dia?            | As cinco de hoje, somando os jogos novos          |
| O caminhão mexe na economia das empresas?  | Não na primeira versão                            |
| Prédio novo para a fronteira?              | Não agora: abre no Ministério, ao lado do Despacho |

## 8. Jogos de carreira: dois por carreira, liberados ao entrar

Pedido do dono (24/12/2026): ideias de jogos que combinem com cada carreira, duas para cada, liberadas ao entrar nela. **A primeira leva, um jogo por carreira, está pronta ([doc 43](43_JOGOS_DE_CARREIRA.md)); a segunda ainda é ideia.** Somam-se aos seis jogos da seção 2, que continuam abertos a todos.

**Protótipos para aprovar:** [PDF](prototipo/Jogos_de_carreira_para_aprovar.pdf) com uma imagem de cada jogo. Para refazer: `node scripts/prototipos/cenas.mjs docs/assets/jogos-de-carreira carreiras` e depois `node scripts/prototipos/pdf.mjs carreiras`.

### 8.1 Como libera

- **Passou na admissão e entrou na carreira:** os dois jogos dela abrem na hora, já na primeira patente, com uma janela "Você liberou…" e o botão **Jogar**.
- **Quem está fora** vê os jogos com cadeado e o caminho para entrar na carreira.
- **Quem já está na carreira** no dia do lançamento recebe os dois sem fazer nada.
- **Licença ou saída:** os jogos fecham, o recorde fica guardado e tudo volta com o retorno.
- **Mais de uma carreira ativa:** a pessoa tem os dois jogos de cada uma.
- **A patente não tranca o jogo:** ela só abre níveis mais difíceis.

O servidor confere a carreira ao abrir a partida; esconder o botão não basta.

### 8.2 As ideias

| Carreira | Jogo (nome provisório) | Grau | Prédio | Partida |
| --- | --- | --- | --- | --- |
| Cientista | **Dados da Nação** | 2 | Laboratório | 90 s |
| Cientista | **Mistura Certa** | 2 | Laboratório | 8 tentativas |
| Engenheiro | **Rede da Cidade** | 2 | Universidade | 90 s |
| Engenheiro | **Ponte Firme** | 4 | Universidade | 3 testes |
| Industrial | **Linha de Montagem** | 3 | Fábrica | 60 s |
| Industrial | **Carga Encaixada** | 2 | Fábrica | 90 s |
| Economista | **Preço Justo** | 2 | Mercado Nacional | 7 dias de feira |
| Economista | **Mesa do Banco** | 3 | Banco Central | 8 rodadas |
| Jurista | **Contradição** | 1 | Tribunal | 3 depoimentos |
| Jurista | **Acordo na Mesa** | 2 | Tribunal | 6 propostas |
| Militar | **Campo Seguro** | 2 | Quartel, no Conflito | 2 min |
| Militar | **Vigia do Radar** | 3 | Quartel, no Conflito | 60 s |

**Cientista**

- **Dados da Nação:** gráficos com números públicos do próprio jogo, como preços, população e produção. A pessoa acha o ponto estranho, a tendência ou o gráfico que não bate com a tabela. Resolve a falta que o dono apontou: hoje a Análise de Dados só abre quando há pesquisa em andamento.
- **Mistura Certa:** descobrir a fórmula secreta de quatro frascos em até oito tentativas. A cada teste, o laboratório diz quantos estão certos e quantos estão fora do lugar.

**Engenheiro**

- **Rede da Cidade:** girar canos e cabos para levar água e luz a todos os prédios sem vazamento. Os prédios acendem quando a rede chega.
- **Ponte Firme:** montar uma ponte com vigas e orçamento limitado, e ver o caminhão atravessar. A nota junta resistência e economia de material.

**Industrial**

- **Linha de Montagem:** peças passam na esteira. Deslizar as defeituosas para fora e deixar as boas seguirem, com a esteira cada vez mais rápida.
- **Carga Encaixada:** girar e encaixar caixas no baú do caminhão, com o frágil por cima. Conversa com a Rota da Carga: um arruma, o outro dirige.

**Economista**

- **Preço Justo:** definir o preço da barraca a cada dia, olhando o clima, o estoque e o preço dos vizinhos. Caro demais sobra; barato demais acaba cedo e perde venda.
- **Mesa do Banco:** em oito rodadas, escolher medidas para segurar a inflação sem parar os empregos. Uma notícia muda o cenário a cada rodada. É uma simulação à parte e **não mexe na economia real do jogo**.

**Jurista**

- **Contradição:** ler depoimentos curtos, comparar com as provas e tocar na frase que não bate. Diferente do Despacho, em que se aplica uma norma: aqui se investiga.
- **Acordo na Mesa:** mediar uma briga entre vizinhos. Cada lado tem um limite escondido, e as reações ajudam a chegar a um acordo que os dois aceitem.

**Militar**

- **Campo Seguro:** abrir um caminho para civis num terreno minado, usando os números que dizem quantas minas há em volta. Só lógica, sem sorte na primeira casa.
- **Vigia do Radar:** pontos cruzam a tela. Conferir sinal, rota e velocidade e classificar como amigo, civil ou desconhecido. O jogo é identificar, não atirar.

### 8.3 Recompensa sugerida

- **XP da carreira, sem Đ por partida:** 20 XP por partida com nota mínima de 60%, dentro do teto diário de XP de trabalho que já existe. O valor entra na Configuração.
- **Uma partida que renda XP por jogo, por dia.** Depois, treino livre.
- **Vale como missão do dia:** cumprir um dos dois jogos conta como a missão própria da carreira. O Đ da missão continua com o mesmo valor e o mesmo limite do [doc 40](40_ALPHA_1_0.md), e a mesma partida não rende XP duas vezes.
- **No Militar, nenhum efeito na guerra:** nem tropa, nem tempo de combate, nem território.

Isso resolve três pontos em aberto do [doc 21](21_CARREIRAS_E_XP.md): o cientista sem pesquisa ativa, o engenheiro sem obra para fazer e a missão igual todo dia.

### 8.4 Por onde começar

Primeiro **um jogo de cada carreira**, para ninguém ficar de fora: Dados da Nação, Rede da Cidade, Carga Encaixada, Preço Justo, Contradição e Campo Seguro. Todos são de grau 1 ou 2. Os outros seis vêm depois.

Enquanto a segunda leva não chega, a entrada na carreira libera só o primeiro jogo, e o segundo aparece como "em breve".

### 8.5 Decisões do dono

| Pergunta | Recomendação |
| --- | --- |
| Quais das 12 ideias ficam? | Todas, em duas levas de seis |
| Jogo de carreira paga Đ? | Não por partida: XP, e conta como missão do dia |
| Quem sai da carreira continua jogando? | Não; o recorde fica guardado |
| Quando começar? | Depois da avaliação da Alpha |
