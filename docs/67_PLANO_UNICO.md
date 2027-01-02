# 67 — Plano único: bairro, Conflito e Alto Comando

**Situação:** PDF versão 1, com 43 páginas, entregue em 02/01/2027 e à espera da validação do dono. **Nada foi programado e o código não está autorizado.** Depois do sim dele, este documento vira o guia detalhado, com o bairro por dentro e o caminho até a produção. O PDF fica na pasta do projeto (`plano-unico/`), fora do repositório por causa do tamanho.

Ele resume e junta os docs [58](58_PLANO_CIDADE_POR_BLOCOS.md), [59](59_PLANO_CONFLITO_INTERATIVO.md), [61](61_PLANO_ABA_GOVERNO.md), [65](65_NOVO_CONCEITO_CIDADES.md) e [66](66_CONFLITO_NO_NOVO_CONCEITO.md). Onde divergir deles, vale este.

## 1. O que o dono pediu (02/01/2027)

- O novo conceito no bairro está interessante; no Conflito está estranho. Refinar um pouco. Ele ainda vai comentar.
- Tropa treinada e criada **só com Democratas**, com **limite de quantidade por patente**, balanceado (ninguém com 300 unidades).
- O que o Alto Comando pode fazer: três esferas (prefeitura, governo do estado, Alto Comando), oito ministérios e imposto dividido em **40% município, 25% estado e 35% Tesouro**, como proposta inicial ajustável.
- Como alguém se torna Alto Comando: **ele vai explicar**. Não inventar a regra.

## 2. O que muda nos planos anteriores

| Assunto | Antes | Agora |
| --- | --- | --- |
| Custo da tropa | Pão, tábua, aço, máquinas e soldo; compra sem limite (doc 59) | Só Đ |
| Quantidade | Alojamento sem limite (doc 59) | Vagas por patente |
| Marcha | Comida e, depois, combustível (docs 59 e 66) | Sem custo |
| Setores novos e cinco medidores (doc 66) | Quatro setores, cinco medidores | Nenhum setor, três medidores |
| Impostos da cidade (doc 65) | 80/20 | 40/25/35 |

## 3. Propostas nossas, a confirmar

| Patente | Vagas | Por batalha | Pesados |
| --- | --- | --- | --- |
| Soldado | 3 | 1 | 0 |
| Cabo | 5 | 2 | 0 |
| Sargento | 8 | 3 | 0 |
| Capitão | 11 | 4 | 3 |
| General | 15 | 6 | 6 |

Vale para Exército, Marinha e Aeronáutica juntos, e conta quem está em treino ou ferido. Preços, exemplos e contas saem de `scripts/prototipos/textos-unico.mjs`. As outras: acelerador não vale no treino; o Đ do treino vai para o cofre da Defesa; empresas vendem para as obras militares; reservista com o limite do Soldado; três estados; ministro propõe, Alto Comando autoriza e o jogo paga; administrador do aplicativo e Alto Comando são papéis separados; dez etapas.

## 4. Cuidados já vistos

- Hoje todo imposto entra no Tesouro, que também paga renda, salários e prêmios. Dividir pede simulação de 90 dias antes (doc 19).
- O orçamento tem dez contas (`MINISTRIES`, em `packages/shared/src/budget.ts`) e a proposta tem oito ministérios. Não apagar conta com saldo.
- Despesa acima de `budget.large_expense_cents` já pede um segundo administrador: o pedido de investimento parte dessa regra.
- O Ministério da Verdade não vê nem muda o ILC de ninguém (doc 24).
- O limite de vagas precisa de trava por cidadão no servidor: dois treinos ao mesmo tempo não podem passar do limite.

## 5. Como refazer o PDF

```bash
scripts/prototipos/fotos-unico.sh /tmp/un                       # fotos dos PDFs anteriores (pede pdfimages)
node scripts/prototipos/unico.mjs /tmp/un                       # cenas e telas novas
node scripts/prototipos/pdf-unico.mjs /tmp/un /tmp/plano.pdf    # falha se algum texto passar do rodapé
```
