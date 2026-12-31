# Microinterações e sensação de conquista

Review do aplicativo inteiro, pedido pelo dono em 2026-12-24, com as correções já feitas. A regra foi resolver nas peças comuns: tela nova já nasce certa.

## 1. O que o review encontrou

| Achado | Antes | Agora |
| --- | --- | --- |
| Abrir o app sem internet | Ia para a tela de login, como se a conta tivesse saído | "Sem conexão. Sua conta continua neste aparelho", com Tentar de novo |
| Mundo ou Conflito não baixou (rede ou deploy novo) | Tela em branco | Aviso com Tentar de novo, e o menu continua |
| Leitura que falha | "Nada por aqui" ou carregando sem fim | O carregamento vira Tentar de novo |
| Erro de rede | Texto do navegador, em inglês, em algumas telas | Mensagem nossa, em português |
| Toque em botão | Só o botão largo respondia | Todo botão, linha, aba e ícone do menu responde |
| Gravação em andamento | Botão ficava cinza | Mantém a cor, gira e ignora o segundo toque |
| Fechar janela | Sumia de uma vez | Desce, a partir de onde o dedo a deixou |
| Abas | O traço pulava e a escolhida podia ficar cortada | O traço cresce e a aba vem para o centro |
| Avisos | Apareciam secos, empilhavam repetidos, 3,5 s para qualquer texto | Entram deslizando, não repetem, duram conforme o texto e saem com um toque |
| Tocar de novo na área do menu | Nada | Volta ao topo |
| Vibração | Só nos jogos, sem como desligar | Curtir, segurar, avisos e conquistas; liga e desliga em Perfil → Som e vibração |
| Menos movimento (ajuste do aparelho) | Valia em parte das telas | Vale em todas; só o giro de carregando e a barra do story continuam |

## 2. Fim de partida

![Quatro finais de partida](assets/interacoes/fim-de-partida.jpg)

A ordem é sempre a mesma e dura 1,5 s: nota, estrelas uma a uma (cada uma com um som mais alto), prêmio subindo e, se houver motivo, confete. **Um toque mostra tudo de uma vez, e os botões valem desde o início.**

| Estrelas | Nota |
| --- | --- |
| 1 | a mínima do jogo |
| 2 | 80% |
| 3 | 95% |

As estrelas só mostram a nota: não pagam nada e não ficam guardadas.

### O que vem da psicologia

| Princípio | Como aparece |
| --- | --- |
| Competência: saber que foi bem, e por quê | Título conforme a nota e o que foi feito ("6 de 7 decisões certas") |
| Retorno proporcional | Confete só com 3 estrelas, nível aberto ou recorde. Se toda partida tivesse festa, a festa não diria nada |
| Pico e fim: lembramos do ponto alto e do final | O prêmio e a festa são a última parte |
| Antecipação | As estrelas acendem em sequência |
| Meta próxima | Uma frase só, com o passo mais perto: "Falta 1 acerto para 2 estrelas" |
| Comparação consigo | "Seu novo recorde", contado pelo servidor no mesmo jogo e nível. Nunca contra outras pessoas |
| Progresso visível | A barra do dia parte de onde estava e avança com o prêmio |
| Erro sem punição | "Quase!" ou "Valeu o treino", com o que faltou |
| Ponto natural de parada | Com o prêmio do dia completo, o botão dourado passa a ser **Concluir**, e não Jogar de novo |

### Entre o erro e o perfeito (31/12/2026)

Pedido do dono: dar um meio-termo a quem não faz perfeito, para a pessoa buscar o perfeito.

**No fim da partida**, em todos os jogos: "Valeu o treino", "Quase!" (até 20 pontos do mínimo), "Bom!" (60), "Muito bem!" (80), "Quase perfeito!" (95) e "Perfeito!" (só com 100). Com três estrelas e menos de 100, a tela diz quantos pontos faltam para o perfeito.

**Na jogada**, nos 12 jogos em que a regra mede a distância até o perfeito:

| Jogo | O que é medido |
| --- | --- |
| Mestre de Obras | O que sobrou para fora, com "Solte um pouco antes" ou "depois" |
| Ponto a Ponto | A distância da porta até o meio da faixa; freada brusca é "Quase!" |
| Raio-X e Siga as Pistas | Em qual tentativa acertou |
| Preço Justo e Mesa do Banco | A nota do dia ou da rodada |
| Mistura Certa | Falta um frasco, ou só a ordem; no fim, quantos testes usou |
| Acordo na Mesa | Só um vizinho não aceitou; no fim, quantas propostas usou |
| Ponte Firme | Até três vigas cederam; no fim, material e testes gastos |
| Plantão Médico | Errou, mas a pressa era a mesma |
| Rota da Carga | Quanto da carga chegou inteira |
| Carga Encaixada | Quanto do baú foi ocupado |

- **Onde:** `apps/web/src/arcade/praise.ts` (`usePraise`, `praiseOf`) e o `Pop` da casca. Jogo novo com jogada graduada usa os dois.
- **Fora:** jogos em que a jogada só pode estar certa ou errada. Ali o "quase" seria inventado.
- Nota, prêmio e regras não mudaram.
- **Corrigido junto:** com movimento reduzido, a palavra no meio da cena sumia antes de dar para ler.

![Avisos nas jogadas](assets/melhoria-dos-jogos/elogios.jpg)

### O que ficou de fora de propósito

Valem os limites do doc 34, seção 5. Nada de sorteio, prêmio surpresa variável, contagem falsa, "quase" inventado (o que falta é a conta exata), nem aviso de perda.

## 3. Outros momentos

- Comemorações do Início (obra, patente), presente do plano, vitória no Infiltrados e missão cumprida no Conflito: confete e vibração.
- Prova de carreira: a nota sobe; confete só no 100%.
- Durante os jogos em 3D, o placar pula quando sobe. Na Memória, o par certo pula e vibra.
- Aviso com ganho ("+Đ", "+10 XP") fica dourado.

- **Venda da empresa (25/12/2026):** o dinheiro conta no recibo, com som de moeda e vibração curta. Confete só em primeira venda, maior venda e marco ([doc 14, seção 12](14_EMPRESAS_E_MERCADO.md)).

### Equipe da empresa (25/12/2026)

![Dias novos, escolha, subida de nível e resultado](assets/interacoes/equipe-nivel.jpg)

| Momento | O que a pessoa vê |
| --- | --- |
| Abrir a Equipe | Cada funcionário tem rosto próprio, capacete do nível (cinza, azul, verde e dourado) e um anel que anda de onde estava, com "+2 dias" |
| Pronto para treinar | O anel fecha e brilha três vezes, com a marca **Treinar** |
| Escolher | O rodapé mostra antes e depois da empresa: "Bônus de produção +60% → +70%" |
| Treinar | Cerimônia de 1,5 s: o capacete troca, a habilidade entra e o ganho conta. Um toque mostra tudo e o botão vale desde o início. Festa grande só para Mestre |
| Depois | Quanto falta para o próximo nível e, se houver outro funcionário pronto, **Treinar outro funcionário** |
| Equipe inteira | "Treinos da equipe 1 de 6", até "Equipe só de Mestres" |
| Voltar à empresa | "+360 kg: sua equipe começou 2 ciclos sozinha desde a sua última visita" |
| Trocar habilidade | A nova pula e fica dourada; sem confete, porque não é conquista |

Tudo sai de números reais do servidor. Os dias e os ciclos já vistos ficam só no aparelho; na primeira visita não há o que comemorar. Os limites da seção 2 continuam: nada de sorteio, urgência ou aviso de perda. Regras em `screens/staff-rules.ts`, desenho em `screens/WorkerFace.tsx`, sons `nivel` e `habilidade`.

## 4. Para quem desenvolve

- `Button` descobre sozinho que o toque começou uma gravação (`src/net.ts`). Não crie giro próprio.
- `Spinner` vira "Tentar de novo" quando uma leitura falha. Numa janela, passe `retry`; quando não espera leitura, `quiet`. **Nunca trate falha como lista vazia** (`.catch(() => setItems([]))`).
- `celebrate()` (`ui/celebrate.ts`) só para conquista de verdade.
- Fim de jogo novo usa `FinaleView`, com a regra em `ui/finale-rules.ts`.
- Efeito com `scrollIntoView` sempre entre chaves: no Chrome novo ele devolve uma promessa, e o React derruba a tela se o efeito a devolver.
- Vibração sempre por `buzz()`, de `src/sound`.
- Dois arquivos na mesma pasta não podem diferir só por maiúscula: no Windows, um toma o lugar do outro.

## 5. O que ainda recomendo

1. **Voltar ao Feed no ponto em que se estava.** Hoje, abrir um perfil e voltar recarrega do topo.
2. **Desfazer** ao apagar comentário, em vez de só avisar.
3. **Puxar para atualizar** no Feed.
