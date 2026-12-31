# 42 — Seis novos mini jogos: regras, telas e conferência

O plano e as ideias estão no [doc 41](41_PLANO_NOVOS_MINI_JOGOS.md). Aqui está como eles foram construídos.

> **Desde 31/12/2026** os jogos têm cinco níveis, regras novas e escolha de nível. Onde houver diferença, vale o [doc 63](63_NIVEIS_DOS_MINI_JOGOS.md).

## 1. Situação

| Parte | Estado |
| --- | --- |
| Regras dos seis jogos, com cinco níveis cada | Pronto |
| Conferência no servidor (refaz a partida e dá a nota) | Pronto |
| Jogador automático que mede a dificuldade | Pronto |
| Telas em 3D, sons e efeitos | Pronto (24/12/2026) |
| Prédio no Mundo e lista de Jogos | Pronto |
| Teste em celulares de verdade | **Falta** |

![Os seis jogos no aplicativo](assets/mini-jogos-novos/telas.jpg)

**Interruptor:** `arcade.open`, na Configuração. Em 1, todos jogam; em 0, só a administração, e os prédios mostram o jogo como desligado.

> Depois vieram mais doze, com a mesma estrutura: quatro que eram de carreira, quatro de coleta e saúde e quatro de ônibus e táxi. Regras no [doc 57](57_PLANO_SERVICOS_DA_CIDADE.md).

## 2. Como funciona

1. O aparelho pede a partida. O servidor confere o nível escolhido pelo histórico da pessoa, sorteia e guarda o tabuleiro.
2. A pessoa joga no aparelho, sem falar com o servidor durante a partida.
3. O aparelho envia **só os toques**, nunca a nota.
4. O servidor refaz a partida com as mesmas regras e calcula a nota.

- **Regras:** `packages/shared/src/arcade/`, um arquivo por jogo. A tela usa as mesmas funções; não pode ter regra própria.
- **Servidor:** `packages/core/src/arcade.ts`. `registerArcade` liga os jogos ao motor de recompensas, e `arcadeOpen` lê o interruptor.
- **Mesma conta em qualquer aparelho:** passos fixos de tempo e nada de seno ou ângulo calculado na hora, que variam entre celulares. O caminhão usa uma tabela arredondada.
- **Toque impossível** (trocar produtos que não combinam, soltar andar depois do fim) invalida o envio.
- **Partida rápida demais:** se os toques somam 30 segundos de jogo e chegam em 10, a partida é recusada.
- **Nível seguinte:** abre com nota 80 ou mais no nível atual. São cinco por jogo.

## 3. Cada jogo

| Jogo | O que o aparelho envia | Como sai a nota |
| --- | --- | --- |
| Posto de Fronteira | A decisão para cada uma das 7 pessoas | Acertos |
| Mestre de Obras | Quanto cada andar balançou antes do toque | Andares; 20 dão a nota cheia |
| Feira Nacional ([doc 55](55_FEIRA_NACIONAL.md)) | Cada troca ou ajuda: casa e direção | Cumprir tudo dá 100 |
| Balões da Praça ([doc 56](56_BALOES_DA_PRACA.md)) | A mira de cada tiro, a escolha na fila e as ajudas | Cumprir tudo dá 100 |
| Entrega do Diário | O instante de cada gesto | 70% distância, 30% jornais entregues |
| Rota da Carga | Cada mudança de volante e pedal | 75% carga inteira, 25% tempo; sem entregar, no máximo 20 |

**O que muda por nível**

| Jogo | Nível 1 | Nível 2 | Nível 3 |
| --- | --- | --- | --- |
| Posto de Fronteira | Validade e nome | Mais número e foto | Mais prazo, que muda no meio do turno |
| Mestre de Obras | Lento | Mais rápido | Rápido e acelerando mais |
| Feira Nacional | Tem 40 fases em vez de níveis ([doc 55](55_FEIRA_NACIONAL.md)) | | |
| Balões da Praça | Tem 40 fases em vez de níveis ([doc 56](56_BALOES_DA_PRACA.md)) | | |
| Entrega do Diário | 70 fileiras | 85, mais rápido | 100, mais rápido e cheio |
| Rota da Carga | Tábua, trajeto curto | Tábua ou trigo | Trigo ou vidro, trajeto longo |

**No Posto de Fronteira, a resposta certa fica só no servidor**, mas os dados para descobri-la estão nos documentos, como em qualquer jogo de achar o erro. Países e nomes são fictícios. Foto errada muda só penteado e óculos, nunca a cor da pele.

## 4. Dificuldade medida

Números da entrega de 24/12/2026. Os atuais, com os cinco níveis, estão no [doc 63](63_NIVEIS_DOS_MINI_JOGOS.md), seção 6.

Nota média do jogador automático em 100 partidas por nível: **atento / distraído**. A nota mínima é 60.

| Jogo | Nível 1 | Nível 2 | Nível 3 |
| --- | --- | --- | --- |
| Posto de Fronteira | 100 / 72 | 100 / 72 | 100 / 72 |
| Mestre de Obras | 100 / 54 | 100 / 43 | 100 / 36 |
| Entrega do Diário | 90 / 81 | 89 / 54 | 88 / 39 |
| Rota da Carga | 96 / 82 | 94 / 79 | 94 / 71 |

Isso mostra que todo nível é possível e que atenção rende mais. **Não mostra como pessoas de verdade vão se sair**: os números finais saem do teste no celular. No Posto de Fronteira e na Rota da Carga, o distraído ainda passa da nota mínima em todos os níveis; são os primeiros pontos a rever depois do teste.

Para medir de novo, em `packages/shared`: `ARCADE_TABLE=1 pnpm exec vitest run --silent=false src/arcade`.

## 5. As telas

| Peça | Onde |
| --- | --- |
| Casca de todos: contagem 3-2-1, relógio que para na pausa, som, giro da tela, voltar que pausa, aviso se o 3D não abrir | `apps/web/src/arcade/Shell.tsx` e `shell.ts` |
| Peças 3D, luz, pessoas e prédios do Mundo | `kit.ts` |
| Cada jogo | `Fronteira`, `Obras`, `Feira`, `Baloes`, `Corrida` e `Carga` (`.tsx`) |
| Instruções e resumo final | `info.ts` |

- **Peso:** os jogos só baixam quando a pessoa toca em **Começar**. Se o celular não acompanha, a cena perde nitidez primeiro e sombra depois, sozinha.
- **Sair do aplicativo no meio** pausa a partida. O servidor dá 3 minutos de folga além do tempo do jogo.
- **Fronteira:** o carimbo já diz se a decisão foi certa e por quê.
- **Obras:** aos 20 andares aparece **Entregar a obra**; quem quiser continua até 60.
- **Feira:** desliza ou toca em duas vizinhas; depois de 7 segundos parado, mostra uma troca possível.
- **Balões:** cada cor tem um símbolo; levar o dedo abaixo do lançador cancela o tiro; tocar na fila escolhe o balão.
- **Entrega:** o gesto vale quando o dedo anda 26 pontos, sem esperar soltar.
- **Rota:** com o celular em pé, a tela é desenhada deitada. As setas do chão evitam mandar dar meia-volta. Com o volante solto e quase alinhado, o caminhão se endireita sozinho.

**Depois:** desafio do dia, recorde no story, meta do esquadrão e parcela de acelerador na primeira vitória da semana (doc 41, seções 4 e 5).

## 6. Decisões tomadas na entrega (o dono pode mudar)

- Os jogos novos dividem as cinco partidas pagas por dia com o Despacho e a Memória, a Đ20 × nota. Assim não entra Đ novo na economia e não foi preciso criar parâmetro.
- A pessoa não escolhia o nível. Desde 31/12/2026, escolhe entre os que já abriu.
- Os balões especiais e as caixas da Feira, que tinham ficado para depois, entraram com as fases ([doc 55](55_FEIRA_NACIONAL.md) e [doc 56](56_BALOES_DA_PRACA.md)).
- A carga da própria empresa na Rota continua fora, à espera de aprovação separada.
- Os jogos entram abertos a todos, com o interruptor `arcade.open` para fechar sem reimplantar.

## 7. Miniaturas

![As 24 miniaturas](assets/mini-jogos/miniaturas.jpg)

- Cada jogo tem uma miniatura quadrada em `apps/web/src/art/mini/<id>.webp`, com um objeto grande por jogo. A tela usa `GameThumb`; um teste falha se faltar alguma.
- As cenas estão em `scripts/prototipos/miniaturas.ts`. Para refazer: `node scripts/prototipos/capas.mjs <pasta> [jogo…]` e depois `python3 scripts/prototipos/capas.py <pasta>`.
- A capa larga continua sendo a cena do próprio jogo. Nos quizzes, no Despacho e na Memória, que não têm cena 3D, a capa é a mesma arte da miniatura.

## 8. Aba Jogos

![Aba Jogos em grade](assets/mini-jogos/aba-jogos.jpg)

- Cada jogo aparece uma vez, no grupo que diz por que abrir agora. O jogo muda de grupo sozinho quando o prêmio do dia acaba.
- **Destaque:** o primeiro jogo que ainda paga hoje. Sem nenhum, o destaque some.
- **Valem prêmio hoje:** com o prêmio da próxima partida por cima da miniatura.
- **Em grupo:** Infiltrados e Copa de Inteligência.
- **Para treinar:** os que já pagaram hoje.
- **De outras carreiras:** com cadeado e o nome da carreira; o toque abre Carreiras.
