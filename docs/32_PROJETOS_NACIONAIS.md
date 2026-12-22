# Projetos nacionais

Entregue em 22/12/2026 (Fase 4c). Uma meta coletiva feita com o trabalho diário das carreiras.

![Projetos nacionais](assets/copa/projetos.png)

## 1. Regras

- Um admin cria o projeto com título, meta (dias de trabalho somados) e, se quiser, uma carreira específica.
- **Para contribuir, é preciso ter cumprido uma missão da carreira no mesmo dia.** Assim o projeto mede trabalho, não cliques.
- **Uma contribuição por cidadão e dia**, somando todos os projetos.
- Ao atingir a meta, o projeto conclui sozinho. Quem contribuiu pelo menos 3 vezes ganha **100 XP** uma única vez, fora do teto diário, na carreira em que mais contribuiu.
- Projeto cancelado não dá XP. Projetos não pagam Đ nem PMC.
- **Vínculo com o SNPP:** uma proposta aprovada que não é pesquisa pode virar projeto. Quando ele conclui, a proposta passa a `executado`. Uma proposta só tem um projeto ativo.

## 2. Configuração

| Chave | Valor | Status |
| --- | --- | --- |
| `xp.national_project` | 100 | aprovado (doc 12) |
| `projects.min_contributions` | 3 | ilustrativo |

## 3. Onde está

- Domínio: `packages/core/src/projects.ts`. Tabelas `national_projects` e `project_contributions` (só inserção, protegida por trigger), migration 0032.
- API: `GET /projects`, `POST /projects/:id/contribute`, `POST /admin/projects`, `POST /admin/projects/:id/cancel`.
- Tela `/projetos`, com atalho no Cidadão e no menu Mais.

## 4. Falta

- Efeito do projeto no Mundo (um prédio que sobe com a barra de progresso).
- Custo do projeto pago pelo orçamento do ministério.
