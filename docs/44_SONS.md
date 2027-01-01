# 44 — Sons do aplicativo

Som de fundo, das telas, dos momentos e dos toques, pedido do dono em 24/12/2026. Tudo é feito na hora pelo próprio aparelho, sem arquivo de áudio. A exceção é o hino, enviado pelo dono ([doc 54](54_CONSTITUICAO_E_HINO.md)).

## 1. O que toca

| Tipo      | Onde                                                                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Ambiente  | Mundo, Conflito, mini jogos e a ronda do Infiltrados                                                                                                   |
| Telas     | Uma assinatura curta para cada área do menu; janela que abre e fecha                                                                                   |
| Momentos  | Patente nova, conquista, baú do plano do dia, obra pronta, prêmio em Đ ou acelerador, fim de partida, marcha, ataque, publicação, curtida e avisos       |
| Interação | Botão comum, botão principal, aba, chave de ligar e desligar, toque no prédio e na província, cartas da Memória, carimbo do Despacho e peças dos jogos |

**Ambiente por lugar:**

- **Mundo:** de dia, pássaros, carros e um sino ao longe; das 18h30 às 6h, grilos e coruja. Vale a hora do aparelho, como a luz do mapa.
- **Conflito:** vento, mar e tambores distantes. Muda com o tema da temporada: vento seco na estiagem, chuva e trovão nas tempestades, sopro no inverno. Com batalha no mapa, ouve-se a artilharia ao longe.
- **Mini jogos:** cada um tem o fundo do seu lugar, como repartição, obra, feira, rua, laboratório, fábrica, água ou radar.
- **Motor:** Rota da Carga, Ponte Firme, Ponto a Ponto, Linha do Bairro, Coleta Nacional e Siga a Indicação. Na Rota da Carga e no Ponto a Ponto, o tom acompanha a velocidade.

## 2. Regras

- Nada toca antes do primeiro toque na tela: é regra dos navegadores.
- Com o app fora da tela, tudo silencia.
- Só toca um fundo por vez. O jogo aberto por cima do Mundo cala a cidade, e a pausa cala o jogo.
- Governo e a tela de entrada têm o hino. Início, Cidadão, Carteira e as outras telas de leitura não têm fundo, só toques.
- Nos jogos, os botões não têm som de interface por cima do som do jogo.
- No Infiltrados, nenhum som revela o que a pessoa não veria.

## 3. Ajustes de quem usa

Em Perfil, seção **Som**: sons do aplicativo (chave geral), som ambiente, hino, toques e avisos, e o volume. A escolha fica no aparelho. O botão de som dos jogos e da sala do Infiltrados é a mesma chave geral; quem já tinha desligado lá continua sem som.

## 4. Como o código se organiza

| Arquivo                            | O que faz                                                                              |
| ---------------------------------- | -------------------------------------------------------------------------------------- |
| `apps/web/src/sound/engine.ts`     | Preferências, liberação pelo toque, volume, limitador e as duas ferramentas de desenho |
| `apps/web/src/sound/effects.ts`    | Os efeitos curtos e `play(nome)`                                                       |
| `apps/web/src/sound/ambient.ts`    | As cenas, `useAmbient(cena)` e o motor do caminhão                                     |
| `apps/web/src/sound/hits.ts`       | Acerto e erro nas partidas, tom que sobe e tique do fim do tempo (seção 8)              |
| `apps/web/src/sound/touch.ts`      | Um ouvido só, no app inteiro, escolhe o som pelo tipo da peça tocada                   |
| `apps/web/src/sound/sound.test.ts` | Confere limites de volume, duração e se todo jogo tem fundo                            |

- **Tela nova já nasce com som de toque.** Peça com som próprio leva `data-som="proprio"`.
- **Trânsito Livre** toca uma sirene curta quando a ambulância aparece (`sirene`).
- **Aviso (`toast`) já tem som** conforme o tom: certo, erro ou informação.
- **Jogo novo** precisa de uma linha em `GAME_SCENES` e outra em `GAME_VOICES`; serviço militar novo, em `SERVICE_SCENES`.

## 5. Conferência

- Todos os efeitos e fundos foram calculados no navegador para medir volume: nenhum estoura, e os fundos ficam abaixo dos momentos.
- No navegador: silêncio antes do primeiro toque; cidade no Mundo; guerra no Conflito; o hino em Governo; radar no Vigia do Radar e silêncio na pausa; nada com a chave geral desligada.

## 6. Decisões tomadas na entrega (o dono pode mudar)

- Som ligado de início, em 70% do volume.
- Sem música contínua, só ambiente: música em repetição cansa em sessões longas. Por isso o hino toca uma vez e não repete.
- Os sons do app não seguem a chave de silencioso do aparelho em todos os celulares; por isso há a chave geral no Perfil.

## 7. O que falta

- **Ouvir em celular de verdade.** O volume foi medido, não escutado: o equilíbrio e o timbre de cada som dependem do ouvido do dono.

A vibração tem chave própria, em Perfil → Som e vibração, e não depende do som ([doc 45](45_MICROINTERACOES.md)).

## 8. Acerto, "quase" e "perfeito" (31/12/2026)

Pedido do dono depois da revisão dos sons. Nas partidas, use `hit()` e `miss()`, nunca `play('certo')`.

- **Melodia pelo quanto faltou.** `hit('perfeito')` fecha no alto; `'quase'` para uma nota antes; `'bom'` tem duas notas; `'pouco'` desce. `miss(true)` é o erro por pouco, sem buzina. Valem as mesmas medidas do aviso na tela ([doc 45](45_MICROINTERACOES.md)).
- **Acertos seguidos sobem de tom**, até uma oitava. O "bom" segura o tom; erro e "foi por pouco" voltam ao começo.
- **Material do jogo** (`GAME_VOICES`): papel, madeira, metal, sineta, água, lixeira, dinheiro, aparelho ou suave. Feira, Balões e Corrida seguem com os sons próprios.
- **Fim do tempo:** tique nos últimos 10 segundos dos jogos e da Memória, e nos últimos 3 de cada pergunta (`useLastSeconds`).
- **Fundos novos:** ônibus, táxi, estrada, cruzamento, madrugada, incêndio, hospital e doca.
- **Alto-falante pequeno:** som grave precisa de um corpo médio, perto de 600 Hz. Medido com um filtro que corta abaixo de 400 Hz, uma simulação: carimbo de -48 para -34 dB, peça que encaixa de -49 para -37 e desabamento de -41 para -27.
- **Ouvir o antes e o agora:** `node scripts/prototipos/sons.mjs <arquivo.html>`.
