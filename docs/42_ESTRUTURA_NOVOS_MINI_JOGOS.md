# 42 — Estrutura dos seis novos mini jogos

O plano e as ideias estão no [doc 41](41_PLANO_NOVOS_MINI_JOGOS.md). Aqui está o que já foi construído e o que cada jogo ainda precisa para chegar ao cidadão.

## 1. Situação

| Parte | Estado |
| --- | --- |
| Regras dos seis jogos, com três níveis cada | Pronto |
| Conferência no servidor (refaz a partida e dá a nota) | Pronto |
| Jogador automático que mede a dificuldade | Pronto |
| Telas, sons e efeitos | Falta, jogo a jogo |
| Aparecer no prédio e na lista de Jogos | Falta: só quando a tela for aprovada |

**Nada disso está visível.** O aplicativo não registra os jogos novos, então nem uma chamada direta ao servidor abre uma partida. Um teste garante isso.

## 2. Como funciona

1. O aparelho pede a partida. O servidor escolhe o nível pelo histórico da pessoa, sorteia e guarda o tabuleiro.
2. A pessoa joga no aparelho, sem falar com o servidor durante a partida.
3. O aparelho envia **só os toques**, nunca a nota.
4. O servidor refaz a partida com as mesmas regras e calcula a nota.

- **Regras:** `packages/shared/src/arcade/`, um arquivo por jogo. A tela usa as mesmas funções; não pode ter regra própria.
- **Servidor:** `packages/core/src/arcade.ts`. `registerArcade(registro, ids)` liga os jogos escolhidos.
- **Mesma conta em qualquer aparelho:** passos fixos de tempo e nada de seno ou ângulo calculado na hora, que variam entre celulares. O caminhão usa uma tabela arredondada.
- **Toque impossível** (trocar produtos que não combinam, soltar andar depois do fim) invalida o envio.
- **Partida rápida demais:** se os toques somam 30 segundos de jogo e chegam em 10, a partida é recusada.
- **Nível seguinte:** abre com nota 80 ou mais no nível atual. São três por jogo.

## 3. Cada jogo

| Jogo | O que o aparelho envia | Como sai a nota |
| --- | --- | --- |
| Posto de Fronteira | A decisão para cada uma das 7 pessoas | Acertos |
| Mestre de Obras | Quanto cada andar balançou antes do toque | Andares; 20 dão a nota cheia |
| Feira Nacional | Cada troca: casa e direção | Pedidos cumpridos, com até 10 pontos por jogadas que sobraram |
| Balões da Praça | A mira de cada tiro | Balões estourados perto da meta; limpar o mural dá 100 |
| Entrega do Diário | O instante de cada gesto | 70% distância, 30% jornais entregues |
| Rota da Carga | Cada mudança de volante e pedal | 75% carga inteira, 25% tempo; sem entregar, no máximo 20 |

**O que muda por nível**

| Jogo | Nível 1 | Nível 2 | Nível 3 |
| --- | --- | --- | --- |
| Posto de Fronteira | Validade e nome | Mais número e foto | Mais prazo, que muda no meio do turno |
| Mestre de Obras | Lento | Mais rápido | Rápido e acelerando mais |
| Feira Nacional | 5 produtos | 6 produtos | 6 produtos, pedidos maiores |
| Balões da Praça | 4 cores | 5 cores | 5 cores, mural maior |
| Entrega do Diário | 70 fileiras | 85, mais rápido | 100, mais rápido e cheio |
| Rota da Carga | Tábua, trajeto curto | Tábua ou trigo | Trigo ou vidro, trajeto longo |

**No Posto de Fronteira, a resposta certa fica só no servidor**, mas os dados para descobri-la estão nos documentos, como em qualquer jogo de achar o erro. Países e nomes são fictícios. Foto errada muda só penteado e óculos, nunca a cor da pele.

## 4. Dificuldade medida

Nota média do jogador automático em 100 partidas por nível: **atento / distraído**. A nota mínima é 60.

| Jogo | Nível 1 | Nível 2 | Nível 3 |
| --- | --- | --- | --- |
| Posto de Fronteira | 100 / 72 | 100 / 72 | 100 / 72 |
| Mestre de Obras | 100 / 54 | 100 / 43 | 100 / 36 |
| Feira Nacional | 99 / 59 | 83 / 47 | 79 / 42 |
| Balões da Praça | 98 / 44 | 85 / 23 | 76 / 15 |
| Entrega do Diário | 90 / 81 | 89 / 54 | 88 / 39 |
| Rota da Carga | 95 / 82 | 92 / 79 | 92 / 71 |

Isso mostra que todo nível é possível e que atenção rende mais. **Não mostra como pessoas de verdade vão se sair**: os números finais saem do teste no celular. No Posto de Fronteira e na Rota da Carga, o distraído ainda passa da nota mínima em todos os níveis; são os primeiros pontos a rever quando houver tela.

Para medir de novo, em `packages/shared`: `ARCADE_TABLE=1 pnpm exec vitest run --silent=false src/arcade`.

## 5. O que falta em cada tela

Vale para todas: instruções curtas na primeira vez, contagem 3-2-1, pausa, som e vibração que desligam, fim com nota e **Jogar de novo**, botão voltar, barra de notificações livre e botões com `tap()` ([doc 35](35_LAYOUT_REFINADO.md)). A base visual são as cenas de `scripts/prototipos/jogos.ts`.

| Etapa | Jogo | Tela | Pronto quando |
| --- | --- | --- | --- |
| A | Posto de Fronteira | Pessoa no balcão, documentos lado a lado, regra do dia, carimbos | Dá para ler tudo em 360×640 sem rolar |
| B | Mestre de Obras | Prédio em 3D com câmera que sobe; toque em qualquer lugar | A nota da tela é igual à do servidor |
| C | Feira Nacional | Tabuleiro 7×7 com arrastar; quedas animadas pelo `onStep` | Toque responde na hora; cada produto se distingue sem cor |
| D | Balões da Praça | Mira com linha de caminho; próximo balão à vista | Cada cor tem símbolo |
| E | Entrega do Diário | Três faixas em 3D; deslizar troca, pula e abaixa | Roda liso num celular fraco de verdade |
| F | Rota da Carga | Na horizontal, volante e pedais; seta para o destino | Dá para dirigir com os dois polegares |

**Para ligar um jogo aprovado:** registrar em `registerMinigames`, incluir em `GET /minigames` e no prédio (`WorldKind.minigames`), criar a tela e testar o caminho completo no navegador.

**Depois dos primeiros jogos:** desafio do dia, recorde no story, meta do esquadrão e parcela de acelerador na primeira vitória da semana (doc 41, seções 4 e 5).

## 6. Decisões tomadas na entrega (o dono pode mudar)

- Os jogos novos dividem as cinco partidas pagas por dia com o Despacho e a Memória, a Đ20 × nota. Assim não entra Đ novo na economia e não foi preciso criar parâmetro.
- A pessoa não escolhe o nível: joga sempre o mais alto que abriu.
- Ficaram para depois as caixas presas da Feira e os balões especiais, que apareciam no plano.
- A carga da própria empresa na Rota continua fora, à espera de aprovação separada.
