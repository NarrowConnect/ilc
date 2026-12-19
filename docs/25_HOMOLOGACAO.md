# 25 — Homologação e indicações ao SRMC (Fase 4a)

Fontes: roadmap 03 (Fase 4a), doc 16 (F6-9, "Indicação ao SRMC") e doc 01 §5. **A Homologação é a fila única do que espera uma decisão humana.** Nada que dê reconhecimento, dinheiro público ou sanção sai só por regra.

## 1. A fila

Tela `/homologacao` (Perfil → Administração → Homologação; só admins). Reúne:

| Item | Origem | Como decide |
| --- | --- | --- |
| **Despesa** | Despesas públicas de ministérios acima da regra (doc 17) | Aprovar ou rejeitar na fila; usa `decideExpense` (quem pediu não aprova) |
| **Pesquisa (SRMC)** | Indicação automática dos maiores contribuintes de uma pesquisa concluída (seção 2) | Homologar (**escolhendo a categoria**, que define o PMC) ou rejeitar, **com motivo** |
| **Mérito (SRMC)** | Indicação de um cidadão (doc 26) | Igual à anterior |
| **Recurso (SRR)** | Recursos abertos da justiça cívica (doc 24) | Só aparece como aviso com link: o julgamento fica em `/justica`, por um admin que não abriu nem decidiu o caso |

Toda decisão vai para a auditoria (`entity = 'homologation'` para indicações; a despesa mantém a auditoria própria). Cidadão comum não vê a fila.

**O que não passa por aqui, de propósito:** admissões e **promoções de carreira** são automáticas por regra (doc 21: XP, missões, tempo, exame e vaga); o admin só edita as regras e as perguntas. Se o dono quiser que a promoção também exija homologação, é uma mudança pequena sobre a fila.

## 2. Indicação ao SRMC (F6-9, 2ª parte)

Quando uma tecnologia **desbloqueia** (`unlockIfReady`), o sistema indica os maiores contribuintes de **PP ativo** daquele projeto:

- até `research.nominees` (3) pessoas, ordenadas pelo PP ativo dado, com mínimo de `research.nominee_min_pp` (20 PP);
- cada indicação nasce `pendente` (`research_nominations`), uma por projeto e pessoa (índice único, idempotente);
- o **PP passivo** das instalações não conta (não é de ninguém);
- **o PMC nunca sai sem homologação.** Ao homologar, o admin escolhe a categoria I–V e o sistema concede o PMC e o certificado (SRMC, doc 26), registrando quem decidiu, quando e por quê.
- Quem foi indicado **não pode homologar o próprio mérito** (`SELF_NOMINATION`).

## 3. Onde está

| O quê | Onde |
| --- | --- |
| Tabela `research_nominations` | `packages/db/src/schema.ts`, migration `0027_homologacao.sql` |
| Indicação no desbloqueio | `nominateContributors` em `packages/core/src/research.ts` |
| Fila e decisões | `packages/core/src/homologation.ts` (testes em `homologation.integration.test.ts`) |
| Rotas | `GET /admin/homologation`, `POST /admin/homologation/:kind/:id/decide` |
| Tela | `apps/web/src/screens/Homologation.tsx` |
| Parâmetros | `research.nominees` 3 · `research.nominee_min_pp` 20 (ilustrativos) |

Captura em `docs/assets/homologacao/`.

## 4. O que ainda falta

- ~~SRMC converter indicações em PMC~~ (entregue, doc 26). Falta a Ordem Nacional do Mérito Democrático.
- Outras origens na fila: certificados, conteúdo (perguntas e itens da Biblioteca enviados por terceiros) e grandes despesas além das de ministérios, quando existirem.
- **Menu Pontuação** como item próprio: hoje é o link "Pontuação e justiça (ILC)" no Perfil; entra o PMC e o ICF quando o SRMC e o SIFT existirem.
- Catálogo de tipos de evento de pontuação (só há o catálogo de infrações, em Justiça → Catálogo).
- Contador de pendências em algum lugar visível (hoje é preciso abrir a tela).
