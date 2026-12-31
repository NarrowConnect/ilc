# 60 — Pesquisa por aba

Pedido do dono em 29/12/2026: perguntar o que cada jogador gostou e não gostou em cada aba do jogo, com múltipla escolha e espaço para ideias, depois de 10 dias de jogo. Ela entra no lugar do questionário da Alpha 1.0 ([doc 40](40_ALPHA_1_0.md), seção 3), que saiu do jogo.

![Telas](assets/pesquisa-por-aba/telas.jpg)

## 1. Para o jogador

- O convite aparece no Início quando a pessoa completa **10 dias em que jogou** (decisão do dono), seguidos ou não. "Agora não" esconde até o dia seguinte.
- São sete partes: uma para cada aba (Início, Mundo, Conflito, Governo, Cidadão e Mais) e uma para o jogo inteiro.
- Em cada aba: nota de 0 a 10, ou "Quase não uso esta aba"; do que gostou; do que não gostou; e uma ideia. **Só a nota é obrigatória.** Quem quase não usa responde por quê.
- No fim: a nota geral, com a mesma pergunta da Alpha, a aba que deve melhorar primeiro e a ideia para o jogo.
- Dá para sair no meio: as respostas ficam guardadas no aparelho, separadas por conta.
- Cada pessoa responde uma vez. Não dá nem tira Đ, XP ou pontuação (decisão do dono).

## 2. Para a administração

**Mais → Pesquisa por aba** (`/admin/pesquisa`):

- **Notas:** a nota geral ao lado da nota da Alpha, a média de cada aba, quantos quase não usam, os motivos mais marcados e a aba que pedem para melhorar primeiro. Quem quase não usa a aba não entra na média dela.
- **Ideias:** os textos, com a aba e a data, sem o nome de quem escreveu. O banco guarda a conta só para impedir resposta repetida.

As respostas antigas continuam em **Mais → Alpha 1.0 → Respostas**.

Em Configuração: `survey.tabs_open` liga e desliga; `survey.after_days` muda os dias.

## 3. Técnico

| Parte | Onde |
| --- | --- |
| Perguntas, validação e contas | `packages/shared/src/tab-survey.ts` |
| Regra e gravação | `packages/core/src/tab-survey.ts` |
| Rotas | `GET` e `POST /survey`; `GET /admin/survey` |
| Telas | `Survey.tsx` e `SurveyAdmin.tsx` |

- Usa a tabela `survey_answers`, que só aceita inserção. `survey` separa as rodadas: `alpha-1.0` e `abas-1`.
- As respostas guardam códigos. O texto de uma opção pode ser melhorado; o código nunca muda de sentido.
- **Mudou uma aba ou uma opção?** Use um `TAB_SURVEY_ID` novo. Isso abre outra rodada para todos, e o painel passa a mostrar só a rodada nova.
- "Não entendi o que fazer", "Difícil achar as coisas" e "Lento ou travando" existem em todas as abas, para dar para comparar.
- Os dias vêm de `user_days`, que começou a ser gravada em 22/12/2026. Quem jogou antes disso não tem esses dias contados.
- A migration `0067_pesquisa_por_aba` aposenta `survey.enabled`, `survey.every_days` e `survey.start_day`, com registro na auditoria. Nenhuma resposta é apagada.

## 4. Decisões tomadas na entrega (o dono pode mudar)

- Uma resposta por pessoa, sem repetir de tempos em tempos.
- "Mais" conta como aba, porque é por ela que se chega a Jogos, Infiltrados e Copa.
- Sem pergunta sobre erros: quem quiser escreve na ideia.
