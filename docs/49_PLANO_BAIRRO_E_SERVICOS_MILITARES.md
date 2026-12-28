# 49 — Plano: miniaturas no bairro, serviços militares animados e aviso de promoção

> **27/12/2026: as quatro etapas estão programadas.** O dono escolheu primeiro as etapas 1 e 2 e, no mesmo dia, pediu os serviços animados já, sem esperar os 7 dias da Alpha.

![Construir, Carreiras, Evolução e Início](assets/bairro/telas.jpg)

- **Para o dono:** [`Bairro_e_servicos_militares.pdf`](prototipo/Bairro_e_servicos_militares.pdf), 12 páginas.
- **Textos e valores propostos:** `scripts/prototipos/textos-servicos.mjs` (fonte única do PDF e das telas).

## 1. O pedido

1. Miniatura de cada prédio na edição do bairro e quantos já existem.
2. Quatro serviços diferentes por patente, com animação própria e mais interação.
3. Horas que faltam na carreira e na patente, não só dias, e aviso ao poder evoluir.

## 2. Como estava antes

| Parte               | Situação                                                                                                  |
| ------------------- | --------------------------------------------------------------------------------------------------------- |
| Tela Construir      | `BuildPage`, em `World.tsx`: só texto. O prédio único que já existe só é recusado ao colocar               |
| Serviços            | 6 em `SERVICES` (`war/rules.ts`): Soldado 2, Cabo 2, Sargento 1, Capitão 1, General 0. Sem cena            |
| Tempo na patente    | `promotionCheck` devolve dias inteiros, arredondados para baixo                                            |
| Aviso de promoção | O próximo passo do Início e o cartão do Conflito já mostravam a promoção pronta (o PDF dizia que não havia aviso: estava errado). Faltavam o aviso no celular, o contador no menu, o aviso de tempo cumprido e o de quem é promovido pela fila |
| Regras sem uso      | `war/challenges.ts` (carga e mensagem) e `war/situations.ts` (decisão no meio) estão escritas e servem aqui |

## 3. Etapa 1: bairro (programada)

- **Foto:** `apps/web/src/world/thumbs.ts` fotografa `modelGeometry(kind)`, o mesmo modelo do mapa. Mudou o modelo, muda a foto. Tira as fotos por categoria, guarda enquanto o app está aberto e solta a placa de vídeo em seguida, porque o celular limita quantas cenas 3D ficam abertas. Sem 3D, a tela segue só com os nomes.
- **Contagem:** vem dos objetos que a tela do Mundo já tem. Sem rota nova e sem migration.
- **Prédio único já colocado:** apagado, com o motivo ao tocar. O servidor continua recusando.
- **Lote:** em uso e livres.
- **Falta medir** o tempo das fotos num celular.

## 4. Etapa 2: horas e aviso (programada)

- `promotionCheck` devolve `readyAt` e `joinedAt`. A tela só conta; quem decide é o servidor. O texto sai de `rankTimeLeft` (`packages/shared/src/careers.ts`): dias e horas e, no último dia, horas e minutos.
- `RankClock` (`apps/web/src/ui`) aparece em Carreiras e no Quartel, nas seis carreiras: barra, quanto falta, quando libera e há quanto tempo a pessoa está na carreira.
- **No jogo:** item `promocao` em `todayForYou`, no próximo passo e no contador do menu (Conflito para a militar, Cidadão para as civis). O da militar abre `/conflito#evolucao`.
- **No celular:** assunto `carreira`, por `promotionNews`, uma vez por pessoa, patente e caso: pode evoluir; só o tempo cumprido, dizendo o que falta; promovido pela fila. Precisa das chaves do doc 36, seção 5.

## 5. Etapa 3: os vinte serviços (programada)

![Serviço em curso, lista, ajuda e desafios](assets/servicos-militares/telas-no-jogo.jpg)

| Patente  | Serviço                   | Tempo   | XP  | Material | Chance | Hospital | Já existia |
| -------- | ------------------------- | ------- | --- | -------- | ------ | -------- | ------ |
| Soldado | Transporte de mantimentos | 20 min | 10 | 4 | – | – | sim |
| Soldado | Manutenção de equipamentos | 45 min | 18 | 8 | – | – | sim |
| Soldado | Montar acampamento | 30 min | 13 | 6 | – | – | não |
| Soldado | Cozinha de campanha | 60 min | 21 | 9 | – | – | não |
| Cabo | Guarda da base | 120 min | 30 | 10 | – | – | sim |
| Cabo | Patrulha de fronteira | 30 min | 30 | 8 | 85% | 2 h | sim |
| Cabo | Posto de rádio | 45 min | 18 | 8 | – | – | não |
| Cabo | Primeiros socorros | 60 min | 21 | 9 | – | – | não |
| Sargento | Apoio em trincheiras | 45 min | 45 | 14 | 75% | 4 h | sim |
| Sargento | Instrução de recrutas | 60 min | 21 | 9 | – | – | não |
| Sargento | Ponte de campanha | 90 min | 26 | 12 | – | – | não |
| Sargento | Reconhecimento | 40 min | 38 | 10 | 80% | 3 h | não |
| Capitão | Resgate de comboio | 60 min | 60 | 20 | 65% | 6 h | sim |
| Capitão | Mesa de operações | 60 min | 21 | 10 | – | – | não |
| Capitão | Reforço das defesas | 90 min | 26 | 14 | – | – | não |
| Capitão | Evacuação de civis | 50 min | 50 | 16 | 70% | 5 h | não |
| General | Revista das tropas | 45 min | 18 | 8 | – | – | não |
| General | Cerimônia da bandeira | 60 min | 21 | 10 | – | – | não |
| General | Exercício nacional | 120 min | 30 | 14 | – | – | não |
| General | Socorro à população | 60 min | 60 | 20 | 65% | 6 h | não |

- **Valores ilustrativos nos 14 novos**, à espera do dono. Seguem o ritmo dos atuais. O teto de 80 XP militar por dia não muda, então a promoção não fica mais rápida. Nenhum paga Đ.
- Os serviços da patente anterior continuam abertos (`minRank`, como hoje).
- **Tabela gravada com 6 serviços:** `servicesSchema` completa o que falta com o padrão, e `seedDefaults` grava os novos ao subir a API, sem mudar os que o admin editou. Há teste que parte dos 6.
- Medalhas contam serviços do histórico: só podem subir. A meta semanal de 40 fica igual.

### Animação

- As cenas ficam em `apps/web/src/conflict/services/scenes.ts`; cada uma é uma função do tempo e fecha o ciclo sem salto. O soldado é o do dono: em `tropas.glb` cada parte da armadura já é uma casca separada, e `trooper.ts` separa braços e pernas e os dobra.
- `ServiceScene` baixa a cena só quando há serviço em curso, uma por vez, e solta a placa de vídeo ao sair. Até ela chegar, sem 3D ou com movimento reduzido, fica a foto (`art/servicos`), a mesma da lista.
- Som de fundo por serviço em `SERVICE_SCENES` (doc 44).
- A cruz da saúde é verde: a cruz vermelha é emblema protegido.
- **Serviço novo** precisa de: `SERVICES`, `DEFAULT_SERVICES`, `TOUCHES`, `SERVICE_ICON`, `SERVICE_SCENES`, uma cena e uma foto; o de risco, também de `CHALLENGE_OF`.
- **Falta medir** a cena num celular.

## 6. Etapa 4: ajuda e desafios (programada)

- **Ajuda** (`war/touch.ts`, `militar.ajuda`): três jogadas de até 6 segundos, uma vez por serviço, enquanto ele corre. Duas certas bastam para somar `war.touch_xp_pct` (10%, ilustrativo) ao XP. Errar, sair ou não tentar não tira nada. Cinco gestos: tocar no tempo, arrastar, girar, segurar e escolher. O servidor sorteia, confere e aplica.
- **Desafio final dos de risco** (`CHALLENGE_OF`): rota na Patrulha e na Evacuação; mensagem cifrada nas Trincheiras e no Reconhecimento; carga do comboio no Resgate e no Socorro. Uma chance só; quem abandona fica com o que já respondeu. Se o tempo da rodada acabar, vale o que estava montado.

## 7. Decisões do dono

| Assunto                       | Recomendação                                                                  |
| ----------------------------- | ----------------------------------------------------------------------------- |
| Quando começar | **Decidido em 27/12/2026:** etapas 1 e 2 e, no mesmo dia, 3 e 4 também |
| Uma animação por serviço (20) ou por patente (5) | Por serviço                                                |
| Serviços da patente anterior  | Continuam abertos                                                             |
| Valores dos 14 novos          | Os da seção 5, em uso; o dono pode mudar em Configuração (`war.services`) |
| Toque na cena                 | Opcional, +10% de XP, sem punição                                             |
| Horas que faltam | Nas seis carreiras (feito) |

## 8. Gerar de novo

```bash
node scripts/prototipos/servicos-3d.mjs <pasta> 1 <cenas…>   # fotos das cenas (60 no lugar de 1: quadros do vídeo)
node scripts/prototipos/servicos.mjs <pasta>                 # telas do protótipo
# copie os .jpg, com até 900 px, para docs/assets/servicos-militares
node scripts/prototipos/pdf-servicos.mjs                     # PDF
# foto da lista: .webp de 400x225 em apps/web/src/art/servicos
```
