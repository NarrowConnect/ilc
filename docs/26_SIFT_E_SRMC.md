# 26 — SIFT (ICF) e SRMC (PMC): fecha a Fase 4b

Fontes: doc 01 §3 (SIFT) e §5 (SRMC). Com isto a Fase 4b fica completa: SARC e SRR (doc 24), SIFT e SRMC (este doc). ILC, ICF e PMC são **independentes**: nenhum altera o outro, nem Đ, XP, carreira ou direitos básicos.

## 1. SIFT: conformidade fiscal e o ICF

O SIFT reaproveita a máquina de casos do doc 24 (prova, notificação, defesa, decisão fundamentada, advertência, penalidade, recurso ao SRR, PNR) com um **segundo indicador**:

- `infraction_types.system` e `civic_cases.system` valem `sarc` (conduta cívica, indicador ILC) ou `sift` (conformidade fiscal, indicador ICF). O sistema do caso vem do tipo da infração.
- **ICF** de 0 a 100, começa em 100, classes A–E (a mesma escala do ILC). Calculado só com os movimentos de casos `sift` (`civicScore(db, userId, 'sift')`). Recurso aberto suspende o efeito, como no ILC.
- **Catálogo fiscal inicial** (categorias I–V, 2/5/10/20/40 pontos): atraso ou erro formal, obrigação declaratória, omissão relevante, sonegação virtual intencional comprovada, fraude organizada ou desvio de recursos públicos virtuais.
- **Diferença para o SARC:** a penalidade fiscal **não exige advertências antes** (`sift.warnings_before_penalty` = 0, ilustrativo). Continua exigindo prova, defesa e decisão fundamentada, e "erro corrigido no prazo" se resolve na defesa (arquivamento). Falta de dinheiro, por si só, não é fraude.
- **Tratamento por classe** (mostrado ao cidadão): A certificado de excelência e procedimentos simplificados · B regulares · C orientação e regularização · D auditoria direcionada a indícios · E análise especializada e eventual responsabilização fundamentada. É informativo; a classe não afeta nada automaticamente.
- Os casos fiscais são abertos por admin no mesmo painel (Justiça → Casos, escolhendo uma infração "Fiscal"); o catálogo ganhou o campo Sistema.

## 2. SRMC: mérito e PMC

- **PMC** = soma de `merit_awards` (só inserção, trigger de bloqueio). Começa em zero, sem teto, não se perde, não se compra, vende, transfere nem converte em Đ, e não dá imunidade nem autoridade. Valores por categoria I–V: 5/10/25/50/100 (`merit.pmc_by_category`, já existia no catálogo).
- **Nunca automático.** O PMC só nasce de uma indicação **homologada** por um admin que escolhe a categoria e escreve o motivo. Duas origens, as duas na fila de Homologação (doc 25):
  1. **Pesquisa:** os maiores contribuintes de PP ativo de uma tecnologia concluída (área Científico e tecnológico);
  2. **Cidadãos:** qualquer cidadão indica um mérito, para si ou para outro (sete áreas: social, bravura, científico, educacional, profissional, ambiental e desportivo), com justificativa de pelo menos 30 caracteres. Máximo de `merit.max_pending_nominations` (3) pendentes por cidadão.
- **Quem indicou ou foi indicado não homologa** (`SELF_NOMINATION`).
- **Grau** (Hierarquia Nacional de Mérito) pelo PMC: I Cidadão de Mérito 25 · II Cidadão Distinto 50 · III Cidadão Exemplar 100 · IV Benemérito da Nação 200 · V Comendador da Democracia 350 · VI Grande Benemérito da Democracia 500 (`merit.grade_thresholds`). Títulos são honoríficos.
- **Certificado:** cada concessão tem um código `MC-000001` (derivado do id) e vai para a auditoria (`merit.awarded`).
- **Privacidade:** o registro é privado (só o cidadão e a administração). Não existe ranking de "melhor cidadão" (doc 01 §5).

## 3. Onde está

| O quê | Onde |
| --- | --- |
| Colunas `system`; tabelas `merit_nominations` e `merit_awards` (AO) | `packages/db/src/schema.ts`, migration `0028_sift_srmc.sql` |
| Catálogo fiscal, ICF, tratamento por classe, áreas e graus | `packages/shared/src/civic.ts`, `merit.ts` |
| SIFT no domínio | `packages/core/src/civic.ts` (`civicScore` por sistema) |
| SRMC no domínio | `packages/core/src/merit.ts` (`nominateMerit`, `decideMeritNomination`, `grantAward`, `meritSummary`) |
| Homologação | `packages/core/src/homologation.ts` (tipos `indicacao` e `merito`, com categoria) |
| Rotas | `GET /merit`, `POST /merit/nominate`; `GET /civic` agora devolve também o `icf` |
| Telas | `/justica` (ICF, PMC, certificados, indicar mérito, catálogo com sistema) e `/homologacao` (categoria) |
| Testes | `merit.integration.test.ts` (SIFT/ICF, SRMC, limite) e ajustes em `homologation.integration.test.ts` |

Captura em `docs/assets/merito/`.

## 4. O que ainda falta

- **Detecção automática** de inconsistências fiscais nos registros do jogo (hoje o admin abre o caso); selo de Excelência Fiscal para empresas (período a definir pelo dono) e ICF por empresa (hoje é por pessoa).
- **Ordem Nacional do Mérito Democrático** (comissão independente), cerimônia anual e composição da comissão (decisões do dono).
- Revogação de mérito concedido por erro (hoje as concessões são imutáveis; correção só por nova decisão).
- **CIA**, papéis de admin separados (DAF, DCF, DRT, comissão do SRMC) e notificação ativa.
- Dois catálogos de pontos existem no `settings` por herança do planejamento inicial (`pnr.*` e `civic.pnr_days`): o código usa `civic.*`; unificar na limpeza dos parâmetros.
