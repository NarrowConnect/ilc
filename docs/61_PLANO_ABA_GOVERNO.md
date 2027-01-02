# 61 — Aba Governo: plano

**Situação:** plano entregue em 30/12/2026, à espera da aprovação do dono. **Nada foi programado no jogo.** O PDF, com 17 páginas, é [`prototipo/Governo_que_anda_toda_semana.pdf`](prototipo/Governo_que_anda_toda_semana.pdf).

![Esplanada](assets/governo/esplanada.jpg)

## 1. O que o dono decidiu (30/12/2026)

| Assunto | Decisão |
| --- | --- |
| Quem faz andar | O jogo, sozinho, toda semana. O dono pausa ou muda quando quiser |
| O que o povo decide | Só obras e pesquisas, como hoje. Sem voto da verba e sem lei da semana |
| Ministros | Jogadores nomeados por ele. Escolhem a meta e publicam no Feed; não mexem em dinheiro |
| Prêmio por participar | Medalhas e títulos, sem Đ e sem acelerador. O voto segue secreto |

## 2. O que falta ele confirmar

| # | Assunto | Proposta |
| --- | --- | --- |
| 1 | Dias | Segunda 9h abre (3 dias), quinta 9h ordem (2 dias), sábado 9h começa, domingo 18h resumo. Cabe em `snpp.stage1_days` e `snpp.stage2_days` de hoje |
| 2 | Verba | Completa cada cofre com o que falta para a próxima obra e a próxima pesquisa; até Đ20.000 por semana; para com o Tesouro abaixo de Đ300.000. Entra no lugar de `budget.allocation_bps` |
| 3 | Quem paga | `WORK_MINISTRY` e `AREA_MINISTRY` já dizem o ministério de cada obra e pesquisa. Hoje só `infraestrutura` e `ciencia` pagam |
| 4 | Pesquisas de rotina | Começam sozinhas quando há vaga. Militar e estratégica, nunca |
| 5 | Nível | 3, 6, 12 e 24 entregas (obra, pesquisa ou meta cumprida). Só visual, nunca desce |
| 6 | Meta da semana | Coletiva, sem prêmio próprio. Os jogos pagam o de sempre, dentro do teto |
| 7 | Cargo | 30 dias, um por pessoa, uma publicação por dia, com moderação |
| 8 | Medalhas e título | Seis medalhas; o título aparece só se a pessoa quiser |

## 3. Achados

- A aba abre no Orçamento, sem ação. Votação é a quinta aba e fica fora da tela em 384 px.
- A votação da próxima obra fica em `/bairro`; Projetos e Justiça, no Cidadão.
- Votação de pesquisa, distribuição da verba, eventos e começo de pesquisa dependem de um administrador. As obras do bairro já andam sozinhas (`townTick`).
- **Pedidos repetidos:** cada `useToday` pede `/today` ao montar. São cinco no arranque (menu, `useNews`, `AllNews`, `Wins` e `PlanNews`). Juntar numa busca só.
- **`Government.tsx` espera `/budget`** antes de mostrar qualquer aba. Se ele falha, nem a Votação abre.

## 4. Etapas

| Etapa | Entrega | Mexe na economia |
| --- | --- | --- |
| 1. Casa arrumada | Aba Hoje, quatro abas, votações juntas e os dois acertos de velocidade | Não |
| 2. Semana sozinha | Job semanal, verba, começo da pesquisa, calendário e painel de pausa | Sim: nasce desligada e passa pelo simulador |
| 3. Ministérios vivos | Página, nível, meta e contas | Não |
| 4. Resumo e medalhas | Resumo de domingo, medalhas e título | Não |
| 5. Ministros | Convite, gabinete e publicação | Não |

Nenhuma pede APK novo.

## 5. Cuidados ao programar

- Os endereços de hoje (`/governo#votacao`, `#ciencia`, `#eventos`, `#constituicao`) continuam valendo.
- Mudar as opções da aba pede `TAB_SURVEY_ID` novo ([doc 60](60_PESQUISA_POR_ABA.md)). Os primeiros convites saem a partir de 31/12/2026: vale guardar as notas de antes da etapa 1.
- O resumo nunca diz em que a pessoa votou: o banco não guarda isso ([doc 23](23_SNPP_PARTICIPACAO_POPULAR.md), seção 2).
- Medalha é recalculada a cada consulta: a medida não pode cair.
- Tudo que o piloto fizer vai para a auditoria, e repetir o job não pode pagar duas vezes.
- **Outros planos:** os índices do resumo são os da cidade (doc 58, em branch própria); declarar guerra segue com o Alto Comando (doc 59, em branch própria).

## 6. Como refazer as imagens

`node scripts/prototipos/governo.mjs docs/assets/governo` e depois `node scripts/prototipos/pdf-governo.mjs`. `hoje-antes.jpg` é captura do jogo num banco de teste.
