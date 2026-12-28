# Copa Nacional de Inteligência

Entregue em 22/12/2026 (Fase 4c). Competição periódica de conhecimentos gerais, com pódio, prêmio em Đ, mérito cívico (PMC) e o Hall da Inteligência Nacional. A proposta de origem está no [doc 12](12_QUIZZES_E_ACADEMIA.md), seção 5.

![Prova](assets/copa/prova.png) ![Resultado](assets/copa/resultado.png)

## 1. Regras

- **Uma prova por cidadão em cada edição.** A participação é gravada quando a prova começa: sair no meio não dá outra chance nem outro sorteio.
- **15 perguntas de 20 segundos**: 9 médias e 6 difíceis para todos, sorteadas de um banco só da Copa.
- **Classificação:** mais acertos; no empate, menor tempo medido no servidor; depois, quem terminou antes.
- **Prêmio** só com o mínimo de acertos (50%). Quem fica abaixo entra na classificação, mas não recebe.
- **Cada resposta mostra na hora se a pessoa acertou** (decisão do dono, 28/12/2026; antes, só no fim da edição). A prova comentada inteira abre quando a edição termina. O tempo do desempate não conta a leitura das correções, e quem sai no meio entrega o que respondeu ([doc 10](10_MINI_JOGOS.md), Correção na hora). Como as perguntas saem de um banco comum, quem já fez a prova pode contar respostas a outra pessoa: vale manter o banco grande.
- **Admins jogam fora da classificação**, porque têm acesso às perguntas.
- **O prêmio depende de homologação** ([doc 25](25_HOMOLOGACAO.md)). Homologar paga o Đ pelo Tesouro (motivo `copa_prize`, fora do teto diário) e concede o PMC anunciado. Rejeitar anula a edição, sem pagar. Quem foi premiado não decide. Tudo vai para a auditoria.

## 2. Ciclo de uma edição

`aberta` → (prazo + tempo de uma prova) → `apuracao` → `encerrada` ou `anulada`. Sem premiados, vai direto para `encerrada`.

A primeira edição é aberta por um admin em `/copa`. Depois, o job `copa.tick` (a cada 10 minutos) apura a edição vencida e abre a próxima quando chega o intervalo. Os prêmios são copiados da Configuração na abertura: mudar o valor não altera uma edição em andamento.

## 3. Configuração (valores ilustrativos)

| Chave | Valor | O que é |
| --- | --- | --- |
| `copa.window_days` | 3 | Dias com a prova aberta |
| `copa.interval_days` | 16 | Dias entre os inícios (4 anos simulados); 0 desliga a abertura automática |
| `copa.min_hits_pct` | 50 | Mínimo de acertos para receber prêmio |
| `copa.prizes` | Đ1.000 e 100 PMC; Đ600 e 60; Đ300 e 30 | Prêmios por colocação |

## 4. Onde está

- Regras e banco: `packages/shared/src/copa.ts` e `copa-bank.ts` (42 perguntas originais: 24 médias e 18 difíceis).
- Domínio: `packages/core/src/copa.ts`. A prova usa o motor de atividades (`copa.prova`).
- Tabelas `copa_editions` e `copa_entries` (migration 0032).
- API: `GET /copa`, `GET /copa/:id/review`, `POST /admin/copa/editions`.
- Tela `/copa`, com atalho em Jogos, no menu Mais e em "Para você hoje".

## 5. Para colocar em produção

1. Reimplantar API, worker e site.
2. Em Jogos → Conteúdo dos mini jogos, tocar em **Banco inicial** (carrega as perguntas da Copa num banco que já existia).
3. Em `/copa`, tocar em **Abrir edição**.

## 6. Falta

- Avisar os premiados no sino e publicar o resultado no Feed.
- Ampliar o banco: com 42 perguntas, elas se repetem de uma edição para outra.
- Categorias por escola ou carreira.
