# 56 — Balões da Praça: mapa de 40 fases

Pedido do dono em 27/12/2026: aprimorar o jogo com o que foi aprendido na Feira Nacional ([doc 55](55_FEIRA_NACIONAL.md)), deixar escolher o balão da fila e dar poderes.

![Mapa, janela da fase, escolha na fila e dois especiais juntos](assets/baloes/telas.jpg)

## 1. O que veio de quem

- **Pedido do dono:** tocar na fila para escolher o balão, e balões com poder.
- **Trazido da Feira, como palpite, para ele confirmar:** 40 fases, tentar de novo à vontade, ajudas ganhas só jogando, posição entre quem a pessoa segue, cumprir tudo vale 100% e recomeçar o mapa mantendo as ajudas.
- **Não mudou:** o prêmio. Até Đ20 por partida, dentro das cinco pagas do dia que os mini jogos dividem. Como na Feira, quem vence recebe os Đ20 inteiros.

## 2. A fila

Aparecem três balões: um no lançador e dois ao lado. Tocar num deles troca com o do lançador e não gasta tiro.

## 3. Balões especiais

Entram no fim da fila quando a jogada é boa.

| Como se ganha | Balão | Efeito |
| --- | --- | --- |
| 5 iguais estourados | Raio | Limpa a linha |
| 6 iguais | Bomba | Estoura em volta |
| 7 ou mais iguais | Arco-íris | Leva todos os da cor em que encosta |
| 9 ou mais soltos | Foguete | Atravessa o mural |

**Juntar dois:** com um especial no lançador, tocar em outro da fila junta os dois num tiro só.

| Dupla | Efeito |
| --- | --- |
| Raio com raio | Linha e coluna |
| Raio com bomba | Três linhas |
| Bomba com bomba | Explosão bem maior |
| Foguete com foguete | Três foguetes em leque |
| Foguete com raio ou bomba | Caminho mais largo, mais o efeito do outro |
| Arco-íris com bomba | Cada balão da cor explode em volta |
| Arco-íris com raio ou foguete | A cor inteira, mais o efeito do outro |
| Arco-íris com arco-íris | O mural inteiro |

## 4. Obstáculos e objetivos

- **Balão amarrado:** a primeira vez solta o laço; a segunda estoura.
- **Vaso:** não junta com nada. Cai quando fica solto ou sai com um especial.
- **Presente:** só conta quando cai ou é atingido por um especial.
- **Camaleão:** muda de cor a cada tiro.
- **Objetivos:** estourar uma cor, soltar laços, derrubar presentes, derrubar balões soltos ou limpar o mural.
- **Teto:** desce depois de alguns tiros sem estourar nada. A tela mostra quantos faltam.

## 5. Estrelas, ajudas e volta no mapa

- **Pontos:** 10 por estouro, 20 por balão solto, até o dobro em sequência e 150 por tiro que sobrou.
- **Estrelas:** vencer dá uma; a segunda e a terceira dependem dos pontos.
- **Ajudas:** bomba, arco-íris e mais 5 tiros. As duas primeiras não gastam tiro. Ganhar, usar e recomeçar seguem a Feira (doc 55, seção 4).
- **Quem já jogava** começa na fase 1.

## 6. Onde está

| Parte | Onde |
| --- | --- |
| Regras, iguais na tela e no servidor | `packages/shared/src/arcade/baloes.ts` |
| As 40 fases, desenhadas em letras | `packages/shared/src/arcade/baloes-phases.ts` |
| Partida e desenho dos balões | `apps/web/src/arcade/Baloes.tsx` e `balloon-art.ts` |

O aparelho envia só os toques: um número é a mira, `[0, i]` escolhe na fila e `[1, k]` usa a ajuda.

**Peças que a Feira e os Balões dividem** (jogo novo com fases usa as mesmas):

| Parte | Onde |
| --- | --- |
| Estrelas e ajudas ganhas (`phaseStars`, `phaseGift`) | `packages/shared/src/arcade/base.ts` |
| Progresso, ajudas, posição e recomeço | `packages/core/src/phases.ts` |
| Tabelas `phase_players` e `phase_wins`, com a coluna `game` | migration `0061_baloes_fases`, que aproveita as tabelas da Feira sem perder nada |
| Rotas `GET /arcade/:game/map`, `GET /arcade/:game/phases/:phase/ranking` e `POST /arcade/:game/restart` | `apps/api/src/routes/activities.ts` |
| Textos e figuras de cada mapa | `apps/web/src/arcade/phase-book.tsx` |
| Placar, objetivos, ajudas e oferta de mais jogadas | `apps/web/src/arcade/phase-ui.tsx` |
| Mapa, janela da fase e resultado | `apps/web/src/screens/PhaseMap.tsx` |

## 7. Dificuldade medida

Vitórias do jogador automático em 50 partidas por fase, sem usar ajudas:

| Fases | Atento | Médio | Distraído |
| --- | --- | --- | --- |
| 1 a 10 | 99% | 83% | 50% |
| 11 a 20 | 96% | 64% | 23% |
| 21 a 30 | 96% | 67% | 21% |
| 31 a 40 | 92% | 46% | 9% |

A mais difícil para o atento é a 32, com 82%. **O jogador automático não é uma pessoa:** os números finais saem do uso de verdade. Tiros e pedidos se ajustam em `baloes-phases.ts`, o que pede novo deploy.

Para medir de novo, em `packages/shared`: `BALOES_TABLE=50 pnpm exec vitest run --silent=false src/arcade/baloes.test.ts`.
