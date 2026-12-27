# 49 — Plano: miniaturas no bairro, serviços militares animados e aviso de promoção

> **Só plano, em 27/12/2026. Nada foi programado no jogo.** O dono pediu o plano e o protótipo em PDF. O código começa depois da aprovação dele.

- **Para o dono:** [`Bairro_e_servicos_militares.pdf`](prototipo/Bairro_e_servicos_militares.pdf), 12 páginas.
- **Textos e valores propostos:** `scripts/prototipos/textos-servicos.mjs` (fonte única do PDF e das telas).

## 1. O pedido

1. Miniatura de cada prédio na edição do bairro e quantos já existem.
2. Quatro serviços diferentes por patente, com animação própria e mais interação.
3. Horas que faltam na carreira e na patente, não só dias, e aviso ao poder evoluir.

## 2. Como está hoje

| Parte               | Situação                                                                                                  |
| ------------------- | --------------------------------------------------------------------------------------------------------- |
| Tela Construir      | `BuildPage`, em `World.tsx`: só texto. O prédio único que já existe só é recusado ao colocar               |
| Serviços            | 6 em `SERVICES` (`war/rules.ts`): Soldado 2, Cabo 2, Sargento 1, Capitão 1, General 0. Sem cena            |
| Tempo na patente    | `promotionCheck` devolve dias inteiros, arredondados para baixo                                            |
| Aviso de promoção   | Não existe. Quem sai da fila é promovido por `fillVacancies` sem ficar sabendo                             |
| Regras sem uso      | `war/challenges.ts` (carga e mensagem) e `war/situations.ts` (decisão no meio) estão escritas e servem aqui |

## 3. Etapa 1: bairro

- A foto sai de `modelGeometry(kind)`, o mesmo modelo do mapa, com um desenhista próprio, uma vez, ao abrir a tela. Não há arquivo de imagem para manter. No protótipo, 12 prédios levaram cerca de 0,25 s sem placa de vídeo; falta medir num celular.
- A contagem usa os objetos que a tela do Mundo já tem. Sem rota nova e sem migration.
- Prédio `unique` já colocado: apagado, com o motivo. O servidor continua recusando.
- Lote: com dono e livres, a partir de `freeLots` e dos terrenos do mapa.
- Descarte o desenhista ao fechar: o celular limita quantas cenas 3D ficam abertas.

## 4. Etapa 2: horas e aviso

- `promotionCheck` passa a devolver `readyAt` (`rankSince` + `minDays`). A tela conta a partir dele; o servidor continua decidindo. Um formatador só, em `packages/shared`: dias e horas; no último dia, horas e minutos.
- Vale em `Careers.tsx` e `Evolution.tsx`, para as seis carreiras. Mostra também o tempo desde `joinedAt`.
- **No jogo:** item `promocao` em `todayForYou` e no contador (Conflito para a militar, Cidadão para as civis).
- **No celular:** assunto `carreira` em `PUSH_TOPICS` e em `findNews()`, com três casos: tudo cumprido, só o tempo cumprido (diz o que falta) e promovido pela fila. Chave única por pessoa, carreira, patente e caso. Precisa das chaves do doc 36, seção 5.

## 5. Etapa 3: os vinte serviços

| Patente  | Serviço                   | Tempo   | XP  | Material | Chance | Hospital | Existe |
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
- **Cuidado principal:** `servicesSchema` exige uma entrada por serviço, e o banco em uso tem `war.services` gravado com 6. Só acrescentar os 14 faria `payTable` falhar e derrubaria a tela do Conflito inteira. O valor gravado precisa ser completado com o padrão na leitura, com teste que parte dos 6.
- Medalhas contam serviços do histórico: só podem subir. A meta semanal de 40 fica igual.

### Animação

- As cenas do protótipo estão em `scripts/prototipos/servicos-3d.ts`; cada uma é uma função do tempo e fecha o ciclo sem salto.
- O soldado é o do dono. Em `tropas.glb` cada parte da armadura já é uma casca separada, então `scripts/prototipos/soldado.ts` separa braços e pernas e os dobra. **Não precisa do `.blend` nem de arquivo novo.**
- No jogo: carregar sob demanda, uma cena por vez, foto parada na lista e com movimento reduzido, e parar ao sair da tela. Trocar o material do protótipo pelo do mapa, mais leve, e medir num celular.
- Som de cada cena por `useAmbient()` e `play()` (doc 44).
- A cruz da saúde é verde: a cruz vermelha é emblema protegido.

## 6. Etapa 4: toque e desafios

- **Toque:** uma vez por serviço, 10 segundos, opcional, +10% de XP. Cinco gestos servem às 20 cenas: arrastar, girar, tocar no tempo certo, segurar e escolher. O servidor sorteia, confere e aplica o bônus na conclusão; o cliente nunca envia XP.
- **Desafio final dos serviços de risco:** rota, mensagem cifrada ou carga do comboio, com as regras que já existem.

## 7. Decisões do dono

| Assunto                       | Recomendação                                                                  |
| ----------------------------- | ----------------------------------------------------------------------------- |
| Quando começar                | Etapas 1 e 2 agora; 3 e 4 depois dos 7 dias de teste da Alpha                  |
| Uma animação por serviço (20) ou por patente (5) | Por serviço                                                |
| Serviços da patente anterior  | Continuam abertos                                                             |
| Valores dos 14 novos          | Os da seção 5                                                                 |
| Toque na cena                 | Opcional, +10% de XP, sem punição                                             |
| Horas que faltam              | Nas seis carreiras                                                            |

## 8. Gerar de novo

```bash
node scripts/prototipos/servicos-3d.mjs <pasta> 1 <cenas…>   # fotos das cenas (60 no lugar de 1: quadros do vídeo)
node scripts/prototipos/servicos.mjs <pasta>                 # telas
# copie os .jpg, com até 900 px, para docs/assets/servicos-militares
node scripts/prototipos/pdf-servicos.mjs                     # PDF
```
