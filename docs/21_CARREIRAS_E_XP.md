# 21 — Carreiras, XP, Biblioteca e Missões (Fase 4c)

> **Alpha 1.0 (24/12/2026):** há missão paga de Đ100, fila de promoção e tempo mínimo de leitura. Onde este texto divergir, vale o [doc 40](40_ALPHA_1_0.md).

Fontes: doc 01 §8, doc 12 (Quizzes e Academia) e roadmap 03 (Fase 4c). **A cidadania é livre; a carreira é opcional; a evolução é conquistada.** XP não é moeda, não se compra, não se converte em Đ e não diminui.

## 1. O que existe

- **6 carreiras.** Civis: Cientista, Engenheiro, Industrial, Economista e Jurista (`packages/shared/src/careers.ts`). Cada uma tem 5 patentes. A 6ª é a Militar, ligada ao Conflito ([doc 33](33_CONFLITO.md)). Polícia e Bombeiros existiram entre 27 e 28/12/2026 e foram encerradas: quem servia leva o XP para uma carreira civil e mantém o salário ([doc 57](57_PLANO_SERVICOS_DA_CIDADE.md), etapa 2).
- **Patentes iguais para todas**, em `settings` (`careers.ranks`): XP mínimo, dias mínimos na patente anterior e vagas por patente (0 = sem limite). Valores ilustrativos: XP 0/150/400/800/1500; dias 0/3/7/8/12; vagas 0/0/0/10/3.
- **Ingresso:** prova de admissão da Academia (10 questões, mínimo 60%, aprovação vale `careers.exam_valid_days` dias). Reprovado espera `careers.exam_retry_hours` (12 h) para tentar de novo. Quem sai ou entra de licença volta sem nova prova e mantém patente e XP.
- **Quiz Profissional** (5 questões, só para quem está ativo na carreira): paga **aceleradores da área** (cientista → pesquisa, engenheiro → construção, industrial → produção; economista e jurista → universal) e **10 XP por acerto**, com teto diário de XP (`xp.daily_cap_quiz`, 50) e `limits.career_quiz_per_day` (2) partidas recompensadas por dia; as seguintes são treino. Não paga Đ.
- **XP de trabalho:** 20 XP por Análise de Dados paga (pesquisa, doc 20) para quem é cientista e por missão cumprida, com teto diário `xp.daily_cap_work` (100).
- **Biblioteca** (`library_items`, 10 conteúdos iniciais, 2 por carreira): o cidadão abre o conteúdo (o relógio começa), espera o tempo mínimo (`library.min_read_seconds`) e responde a uma pergunta de compreensão. O XP vem **uma vez por conteúdo** e só pela conclusão: leitura 5, artigo 10, exercício 15, material 25, módulo 50 (`library.xp_by_kind`), com teto diário próprio (`xp.daily_cap_library`, 60). Com o teto do dia usado, o conteúdo **não** é dado como concluído (o XP continua devido para outro dia). A resposta certa nunca sai do servidor e as alternativas vêm embaralhadas por cidadão.
- **Missões profissionais** (diárias, `MISSIONS` em `careers.ts`): cada carreira tem o Quiz Profissional e uma missão própria (cientista: Análise de Dados paga; engenheiro: obra concluída; industrial: ciclo de produção concluído; economista: negociação no Mercado Nacional ou com outro jogador; jurista: Quiz Constitucional). O servidor **confere o progresso no banco** e dá 20 XP de trabalho, uma vez por missão e por dia. As missões cumpridas na patente atual contam para a promoção (`careers.ranks.missions`: 0/2/4/8/12).
- **Jogos da carreira**, dois por carreira ([doc 43](43_JOGOS_DE_CARREIRA.md)): a primeira vitória do dia em cada um dá 20 XP e também cumpre a missão própria.
- **Promoção** (`POST /careers/:id/promote`): exige XP da próxima patente, missões cumpridas na patente atual, tempo na patente atual, exame de promoção aprovado depois da última promoção (10 questões, mínimo 80%) e vaga. Trava por carreira: duas promoções simultâneas não passam da última vaga. Cada passo recusado diz o que falta (`PROMO_XP`, `PROMO_MISSIONS`, `PROMO_TIME`, `PROMO_EXAM`, `PROMO_VACANCY`).
- **Auditoria** de ingresso, retorno, licença, saída, promoção e edição de perguntas (`audit_log`).

## 2. Dados e motor

- Migration `0024_biblioteca_missoes`: `library_items`, `library_progress` e `mission_claims` (só inserção).
- Migration `0023_carreiras_xp`: `career_questions` (banco de perguntas, 60 de partida: 12 por carreira, editável pelo admin), `career_members`, `career_exam_attempts` (só inserção) e `xp_events` (só inserção, chave idempotente).
- O motor de atividades ganhou `ctx.userId` e `ctx.now` no `start` e o gancho `onFinish` (roda na mesma transação do pagamento): é por ele que o Quiz Profissional dá XP e que exames gravam a tentativa. Atividades: `carreira.quiz.<id>`, `carreira.admissao.<id>`, `carreira.promocao.<id>`.
- `grantXp` é o único caminho do XP: só para quem está ativo, com teto por fonte, idempotente.

## 3. API e tela

- Cidadão: `GET /careers/:id/library`, `GET /library/:itemId`, `POST /library/:itemId/complete`, `GET /careers/:id/missions`, `POST /missions/:missionId/claim`, `GET /careers`, `POST /careers/:id/join`, `/promote`, `/status` (licença ou saída); provas pelas rotas genéricas de atividades.
- Admin: `POST /admin/library`, `GET /admin/careers/:career/questions`, `POST /admin/careers/questions`, `PATCH /admin/careers/questions/:id`.
- Tela `/carreiras` (Perfil → Carreiras e XP): patente, barra de XP, checklist de promoção, Quiz, Exame, Promover, Licença e Prova de admissão. Capturas em `docs/assets/carreiras/`.

O Quiz Profissional, a prova de ingresso e o exame mostram a correção a cada resposta ([doc 10](10_MINI_JOGOS.md), Correção na hora). Sair depois de ver um resultado gasta a tentativa.

## 4. Fica para depois

- **Entregues em 22/12/2026:** Copa ([doc 31](31_COPA_DE_INTELIGENCIA.md)), projetos nacionais ([doc 32](32_PROJETOS_NACIONAIS.md)) e a tela `/admin/carreiras` para as perguntas e os conteúdos.
- Falta a revisão do conteúdo por especialistas (as 60 perguntas e os 10 conteúdos iniciais são básicos).
- Homologação por admin (4a), SARC/SIFT/SRR/SRMC (4b) e SNPP (4d).
- **Quiz Profissional com aceleradores de área fecha o F5-13 para as áreas que existem hoje** (pesquisa, construção, produção); `producao_militar` espera a Fase 7.
- Aprovação do dono: números de `careers.ranks`, tetos de XP e intervalo entre provas (todos `ilustrativo`, exceto notas mínimas e XP por acerto, que vêm do doc 12).

## Tempo na patente e aviso

**Ritmo (28/12/2026, pedido do dono):** a última patente sai em no mínimo 30 dias (3, 7, 8 e 12), em vez de 54. São dias corridos desde a entrada. XP, missões, exame e vagas não mudaram: 1.500 XP em 30 dias pedem 50 por dia. `applyCareerPace` faz a troca uma vez no banco em uso e só mexe nos dias, se ainda forem os da Alpha.

`RankClock` mostra quanto falta em dias e horas, quando libera e há quanto tempo a pessoa está na carreira. Ao poder evoluir, ela vê no jogo e recebe no celular: veja o [doc 49, seção 4](49_PLANO_BAIRRO_E_SERVICOS_MILITARES.md).

## Salário diário (28/12/2026)

Pedido do dono: salário passivo por patente, com valores diferentes por carreira e Đ500 na última patente da que mais paga.

| Carreira | 1ª | 2ª | 3ª | 4ª | 5ª |
| --- | --- | --- | --- | --- | --- |
| Jurista | Đ75 | Đ140 | Đ225 | Đ350 | **Đ500** |
| Cientista | Đ70 | Đ125 | Đ200 | Đ315 | Đ450 |
| Engenheiro | Đ65 | Đ120 | Đ190 | Đ300 | Đ425 |
| Militar e Economista | Đ60 | Đ110 | Đ180 | Đ280 | Đ400 |
| Industrial | Đ50 | Đ100 | Đ160 | Đ245 | Đ350 |

- **Quem paga:** o Tesouro, pela fila `careers.salaries`, às 00:05 (`payCareerSalaries`). Uma vez por pessoa e dia, com chave `salario:<pessoa>:<dia>`. Sem saldo, para e tenta de novo.
- **Um salário por pessoa:** o maior entre as carreiras ativas. Licença não recebe.
- **Pausa** depois de `careers.salary_idle_days` (7) dias sem abrir o jogo; volta no dia seguinte ao retorno.
- **Fora do teto** de Đ300 por dia e **dentro do IR**, como prevê o doc 01. Motivo próprio no livro de contas: `career_salary`.
- **Valores** em `careers.salaries` (ilustrativo), editáveis em Configuração.
- **Tela:** uma linha em cada carreira, com a tabela inteira ao tocar; quem ainda não entrou vê a faixa.
- **Simulação:** resultados no [doc 19](19_SIMULADOR_ECONOMIA.md), seção Salários das carreiras.

## Habilidades

O XP de cada carreira civil dá pontos para a árvore de habilidades dela: veja o [doc 34, seção 8](34_PLANO_FIDELIZACAO.md). A árvore militar está no [doc 33](33_CONFLITO.md).

## Validação das carreiras (24/12/2026)

Pedido do dono, que entrou como cientista e não achou a análise de dados. Comparação do que existe com a Etapa 3 da Alpha.

**Completo nas 6 carreiras:** admissão, Quiz Profissional, exame, promoção com vagas e fila, licença, XP com tetos, Biblioteca e habilidades (a árvore militar fica no Conflito).

**Corrigido nesta entrega**
- A missão não levava ao lugar em que se cumpre. Agora tem o botão **Ir** ou **Jogar** (`MissionDef.route`), e `/governo#ciencia` abre a aba certa.
- A missão impossível no momento parecia quebrada. Agora diz o motivo (`blocked`): sem pesquisa em andamento, sem empresa ou casa no nível máximo.
- A missão do economista só contava o Mercado Nacional. Agora conta também a negociação com outro jogador, para os dois lados.

**Falta decidir (não foi mudado)**

| Ponto | Situação | Sugestão |
|---|---|---|
| Cientista sem pesquisa ativa | A Análise de Dados só abre com pesquisa em andamento, que só a administração inicia e que precisa de verba no Ministério | Análise de dados públicos do governo, sem pontos de pesquisa, quando não houver pesquisa |
| Engenheiro | Só há 3 obras por terreno. Depois da casa grande, a missão própria acaba para sempre | Missão diária de vistoria ou projeto |
| Nota mínima | Terminar a Análise ou os quizzes com zero acerto cumpre a missão | Exigir 60% |
| Variedade | Uma missão própria por carreira, igual todo dia e em toda patente | 3 por carreira, com rodízio e dificuldade por patente |
| Patentes civis | Só dão o título; na militar abrem serviços e comando | Uma função nova por patente |
| Biblioteca | 2 textos por carreira | Material por nível, junto com os exames ([doc 40](40_ALPHA_1_0.md), seção 11) |
| Contrato avulso | Valor e limite configurados, sem atividade | Usar como segunda missão paga |
| Carreiras do planejamento | Diplomática e Administrativa não existem (doc 01, seção 8.1) | Depois da Alpha |

**Proposta para o cientista, o engenheiro e a variedade:** dois jogos por carreira, liberados ao entrar ([doc 41, seção 8](41_PLANO_NOVOS_MINI_JOGOS.md)).
