# 21 — Carreiras e XP (Fase 4c, primeira fatia)

Fontes: doc 01 §8, doc 12 (Quizzes e Academia) e roadmap 03 (Fase 4c). **A cidadania é livre; a carreira é opcional; a evolução é conquistada.** XP não é moeda, não se compra, não se converte em Đ e não diminui.

## 1. O que existe

- **5 carreiras:** Cientista, Engenheiro, Industrial, Economista e Jurista (`packages/shared/src/careers.ts`). Cada uma tem 5 patentes. A militar entra com a Fase 7 (doc 08).
- **Patentes iguais para todas**, em `settings` (`careers.ranks`): XP mínimo, dias mínimos na patente anterior e vagas por patente (0 = sem limite). Valores ilustrativos: XP 0/150/400/800/1500; dias 0/3/7/14/30; vagas 0/0/0/10/3.
- **Ingresso:** prova de admissão da Academia (10 questões, mínimo 60%, aprovação vale `careers.exam_valid_days` dias). Reprovado espera `careers.exam_retry_hours` (12 h) para tentar de novo. Quem sai ou entra de licença volta sem nova prova e mantém patente e XP.
- **Quiz Profissional** (5 questões, só para quem está ativo na carreira): paga **aceleradores da área** (cientista → pesquisa, engenheiro → construção, industrial → produção; economista e jurista → universal) e **10 XP por acerto**, com teto diário de XP (`xp.daily_cap_quiz`, 50) e `limits.career_quiz_per_day` (2) partidas recompensadas por dia; as seguintes são treino. Não paga Đ.
- **XP de trabalho:** 20 XP por Análise de Dados paga (pesquisa, doc 20) para quem é cientista, teto diário `xp.daily_cap_work` (100). Biblioteca (XP por conteúdo) fica para a próxima fatia.
- **Promoção** (`POST /careers/:id/promote`): exige XP da próxima patente, tempo na patente atual, exame de promoção aprovado depois da última promoção (10 questões, mínimo 80%) e vaga. Trava por carreira: duas promoções simultâneas não passam da última vaga. Cada passo recusado diz o que falta (`PROMO_XP`, `PROMO_TIME`, `PROMO_EXAM`, `PROMO_VACANCY`).
- **Auditoria** de ingresso, retorno, licença, saída, promoção e edição de perguntas (`audit_log`).

## 2. Dados e motor

- Migration `0023_carreiras_xp`: `career_questions` (banco de perguntas, 60 de partida: 12 por carreira, editável pelo admin), `career_members`, `career_exam_attempts` (só inserção) e `xp_events` (só inserção, chave idempotente).
- O motor de atividades ganhou `ctx.userId` e `ctx.now` no `start` e o gancho `onFinish` (roda na mesma transação do pagamento): é por ele que o Quiz Profissional dá XP e que exames gravam a tentativa. Atividades: `carreira.quiz.<id>`, `carreira.admissao.<id>`, `carreira.promocao.<id>`.
- `grantXp` é o único caminho do XP: só para quem está ativo, com teto por fonte, idempotente.

## 3. API e tela

- Cidadão: `GET /careers`, `POST /careers/:id/join`, `/promote`, `/status` (licença ou saída); provas pelas rotas genéricas de atividades.
- Admin: `GET /admin/careers/:career/questions`, `POST /admin/careers/questions`, `PATCH /admin/careers/questions/:id`.
- Tela `/carreiras` (Perfil → Carreiras e XP): patente, barra de XP, checklist de promoção, Quiz, Exame, Promover, Licença e Prova de admissão. Capturas em `docs/assets/carreiras/`.

## 4. Fica para depois

- Missões profissionais (critério de promoção "N missões" do doc 01), Biblioteca (XP por conteúdo), Copa Nacional, tela de admin das perguntas e conteúdo revisado por especialistas (as 60 perguntas iniciais são básicas e precisam de revisão).
- Homologação por admin (4a), SARC/SIFT/SRR/SRMC (4b) e SNPP (4d).
- **Quiz Profissional com aceleradores de área fecha o F5-13 para as áreas que existem hoje** (pesquisa, construção, produção); `producao_militar` espera a Fase 7.
- Aprovação do dono: números de `careers.ranks`, tetos de XP e intervalo entre provas (todos `ilustrativo`, exceto notas mínimas e XP por acerto, que vêm do doc 12).
