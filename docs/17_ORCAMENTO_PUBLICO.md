# 17 — Orçamento público (SNOP) e Portal da Transparência

> **Alpha 1.0 (24/12/2026):** a emissão inicial se divide em 80% Reserva, 15% Tesouro e 5% fundo do Mercado Nacional. Onde este texto divergir, vale o [doc 40](40_ALPHA_1_0.md).

Entregue em 19/12/2026 (Fase 5, F5-10). Plano de origem: `docs/16_PLANO_FASES_5_E_6.md`. Regras: doc 01 §14.4 e §16.

## 1. Regras

- **Um ministério, uma conta institucional** (`accounts.kind = 'institution'`, código `ministry:<id>`), criada na primeira distribuição. Os 10 ministérios estão em `packages/shared/src/budget.ts`: Defesa, Renda cidadã, Salários públicos, Infraestrutura, Desenvolvimento econômico, Ciência e tecnologia, Esportes e cultura, **Saúde**, **Educação** e Reserva. Saúde e educação foram acrescentadas ao exemplo do doc 01, como o plano pedia.
- **Dotação** em `budget.allocation_bps` (soma 10.000 = 100%, `ilustrativo`; padrão: 15/15/15/12/8/5/3/10/10/7). O admin edita em Perfil → Configuração; a validação exige todos os ministérios e soma exata. A sobra de centavos vai para a Reserva.
- **Distribuição:** o admin informa um valor, que sai do **saldo do Tesouro** e é repartido pelas dotações (motivo `budget_allocation`, chave `budget:<Idempotency-Key>:<ministério>`, só inserção em `budget_allocations`). **Sem emissão para cobrir déficit:** valor acima do saldo falha com `INSUFFICIENT_FUNDS`.
- **Despesa:** sai da conta do ministério para uma **empresa contratada** (por CNE), nunca para conta pessoal (motivo `public_expense`). Até `budget.large_expense_cents` (Đ5.000, `ilustrativo`) é paga na hora. Acima disso fica `pendente` e **outro administrador** (não quem pediu) aprova ou rejeita; o autor recebe `SAME_APPROVER`. Sem dotação suficiente: `MINISTRY_FUNDS`.
- **Obras do bairro** (doc 53): a verba sai do Ministério da Infraestrutura quando a obra abre, fica na conta `town:works` e paga cada entrega de material (motivo `public_expense`). O total aparece no Portal. O que sobra volta ao ministério.
- Toda distribuição e toda mudança de estado de despesa vão para `audit_log` (entidade `budget`).
- **Interino:** o "ministro" é o administrador. A Homologação real (Fase 4a) substitui a segunda aprovação.

## 2. Portal da Transparência

`GET /budget` (qualquer usuário autenticado): saldo do Tesouro, total distribuído e gasto, por ministério (recebido, gasto, saldo, pendências) e as 20 últimas despesas pagas (descrição, categoria, ministério, fornecedor e CNE). **Não expõe usuários** (teste garante: sem `requestedBy`, `decidedBy` nem e-mail).

## 3. API e tela

- Admin: `POST /admin/budget/distribute` (cabeçalho `Idempotency-Key`), `POST /admin/budget/expenses`, `GET /admin/budget/pending`, `POST /admin/budget/expenses/:id/decision` (`{ approve }`).
- Tela **Governo** (aba do menu, antes "Em construção"): abas Ministérios, Despesas e, para admin, Administração (distribuir, nova despesa, aprovações pendentes).
- Dados: migration `0020` (`budget_allocations` só inserção com triggers; `public_expenses`).
- Testes: `budget.integration.test.ts` (dotação fecha no total, idempotência, sem saldo não emite, pequena paga na hora, grande exige outro admin, rejeitada não move, ministério sem verba, Portal sem dados pessoais, ledger fecha) e `budget.test.ts` (shared).

## 4. Ficou para depois

- **Licitações** (demanda do ministério, propostas das empresas, vencedor por critério objetivo): entram com a Fase 6 (Pesquisa) e a Defesa, que são os primeiros compradores. Hoje a despesa é um contrato direto.
- Distribuição automática mensal: hoje manual, por decisão do admin.
- Despesas que pagam renda cidadã ou salários públicos por dentro dos ministérios correspondentes (hoje a PRBC sai direto do Tesouro).
