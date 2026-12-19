# 24 — Justiça cívica: SARC e SRR (Fase 4b, 1ª fatia)

Fontes: doc 01 §2 (ILC 2.0), §4 (SARC) e §6 (SRR). **Toda penalidade exige fundamento normativo, comprovação e defesa.** O ILC é um indicador administrativo privado, independente de Đ, XP, carreira, PMC e do ICF. Não há monitoramento da vida real nem punição por opinião, crença ou crítica.

Esta fatia entrega o **SARC** (casos, três advertências, perda de pontos) e o **SRR** (recursos, efeito suspensivo, julgador independente, PNR). **SIFT** (ICF e classes fiscais) e **SRMC** (PMC e certificados) ficam para as próximas fatias.

## 1. O ILC

Escala de 0 a 100, começa em 100 (`civic.base_score`). Classes: A 90–100 · B 75–89 · C 50–74 · D 25–49 · E 0–24 (`ilcClass`, shared). O ILC é **calculado**: 100 + soma de `civic_events` (só inserção, trigger de bloqueio), limitado a 0–100. Os pontos de um caso com **recurso aberto não contam** (efeito suspensivo) e aparecem como "pontos suspensos".

## 2. SARC: do caso à decisão

1. **Catálogo** (`infraction_types`, 6 tipos iniciais, o admin edita em Justiça → Catálogo): só se pune conduta que está lá (legalidade). Categorias I a V.
2. **Abrir caso** (admin): cidadão (e-mail), infração do catálogo e **prova** (mínimo de 20 caracteres). Não se abre caso contra si mesmo. O cidadão é **notificado** (o caso aparece em Perfil → Justiça cívica) e tem `civic.defense_days` (7) para se **defender**.
3. **Sem sanção sem defesa:** o admin só decide depois da defesa ou do fim do prazo (`DEFENSE_OPEN`). Defesa fora do prazo é recusada (`DEFENSE_CLOSED`).
4. **Decisão fundamentada** (outro ato humano; **nunca há sanção só automática**): arquivar, advertir ou penalizar.
   - **Advertência:** não tira pontos. Numera a 1ª (orientação), 2ª (reincidência) e 3ª (final) advertência **equivalente** (mesma infração) **válida**. Validade por categoria (30/60/90/180 dias; `civic.warning_valid_days`).
   - **Penalidade:** só depois de `civic.warnings_before_penalty` (3) advertências válidas da mesma infração (`WARNINGS_FIRST`). A **categoria V** vai direto a processo, mas não dispensa notificação, prova e defesa. Tira os pontos da categoria (2/5/10/20/40; `civic.points_by_category`).
5. **Regularização** (admin, DRC): confirma que o cidadão regularizou uma penalidade; o PNR passa a contar daí.

## 3. SRR: recursos

- **Quem recorre:** o próprio cidadão, de uma advertência ou penalidade **decidida**. Recorrer **não penaliza**.
- **Prazos** (contados da decisão): contestar **advertência** 15 dias (`civic.appeal_days_warning`) e **perda de pontos** 30 dias (`civic.appeal_days_penalty`). **Novas provas** (revisão extraordinária): a qualquer momento.
- **Efeito suspensivo:** enquanto há recurso aberto, os pontos do caso deixam de contar e a advertência deixa de valer para as três. Um recurso aberto por caso.
- **Independência:** quem **abriu** ou **decidiu** o caso **não pode julgar** o recurso (`SAME_JUDGE`). Exige pelo menos 2 admins além de quem abre ou decide. A tela avisa quando o julgador seria impedido.
- **Resultados:** **deferido** (reverte o caso; a penalidade devolve todos os pontos; a advertência deixa de contar), **parcial** (só para perda de pontos; devolve de 1 a N−1 pontos), **indeferido** (encerra a suspensão) e **reaberto** por falta de provas (devolve os pontos, volta à fase de defesa com novo prazo e sem efeito até nova decisão).
- **PNR** (job diário `civic.rehab`, 00:10): devolve os pontos de uma penalidade **regularizada** depois do período limpo da categoria (30/60/90/180/365 dias; `civic.pnr_days`), contado da regularização, **se não houve nova infração equivalente decidida** depois dela. Idempotente (chave `civic:pnr:<caso>`), limitado a 100. O "erro reconhecido" é o deferimento do recurso, que restitui na hora.

## 4. Garantias (todas com teste)

Sem conduta fora do catálogo · sem caso sem prova · sem decisão sem fundamento · sem sanção sem defesa · sem penalidade antes das três advertências (exceto V) · advertência não tira pontos · advertência expira · recorrer não penaliza e suspende o efeito · julgador diferente · prazos de recurso · PNR só com regularização, período limpo e sem reincidência · ILC entre 0 e 100 · movimentos imutáveis · o Đ (ledger) não é tocado · toda ação vai para a auditoria (`entity = 'civic'`).

## 5. Onde está

| O quê | Onde |
| --- | --- |
| Tabelas `infraction_types`, `civic_cases`, `civic_events` (AO), `civic_appeals` | `packages/db/src/schema.ts`, migration `0026_justica_civica.sql` |
| Categorias, classes, catálogo inicial | `packages/shared/src/civic.ts` |
| Domínio | `packages/core/src/civic.ts` (testes em `civic.integration.test.ts`, 8 casos) |
| Rotas do cidadão | `apps/api/src/routes/civic.ts`: `GET /civic`, `POST /civic/cases/:id/defense`, `.../appeal` |
| Rotas do admin | `apps/api/src/routes/admin.ts`: `/admin/civic` (casos, decisão, regularização, recursos, catálogo) |
| Job | `civic.rehab` em `apps/worker/src/main.ts` |
| Tela | `/justica` (Perfil → Justiça cívica): registro do cidadão e, para admins, abas Casos, Recursos e Catálogo |

Capturas em `docs/assets/justica/`.

## 6. Parâmetros (Configuração, todos ilustrativos)

`civic.base_score` 100 · `civic.points_by_category` 2/5/10/20/40 · `civic.warning_valid_days` 30/60/90/180/0 · `civic.warnings_before_penalty` 3 · `civic.defense_days` 7 · `civic.appeal_days_warning` 15 · `civic.appeal_days_penalty` 30 · `civic.pnr_days` 30/60/90/180/365. Os valores do doc 01 são "propostos"; o dono aprova.

## 7. O que ainda falta

- **SIFT:** casos fiscais, ICF, classes A–E das empresas e regularização (4b, próxima fatia). Hoje o ILC não depende do ICF, como manda o doc 01.
- **SRMC:** indicação → homologação → PMC → certificado; graus I–VI; Ordem Nacional.
- **CIA** (apuração de abusos dos próprios agentes) e instância externa (Justiça Nacional).
- Notificação ativa (push/Feed): hoje a notificação é o caso no Perfil; o cidadão não é avisado fora do app.
- Papéis de admin separados (DRA, DRC, SARC): hoje qualquer admin faz todos os papéis, só com a regra de julgador diferente.
- Efeitos do ILC em outras regras (hoje nenhum, de propósito): decisão do dono.
