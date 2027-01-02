# 67 — Plano único: bairro, Conflito e Alto Comando

**Situação:** PDF versão 3, com 130 páginas, entregue em 01/01/2027 à noite (São Paulo). O dono vai revisar e comentar nele. **Nada foi programado e o código não está autorizado.** Depois do sim dele, este documento vira o guia detalhado, com o bairro por dentro e o caminho até a produção. O PDF fica na pasta do projeto (`plano-unico/`), fora do repositório por causa do tamanho.

Ele resume e junta os docs [58](58_PLANO_CIDADE_POR_BLOCOS.md), [59](59_PLANO_CONFLITO_INTERATIVO.md), [61](61_PLANO_ABA_GOVERNO.md), [65](65_NOVO_CONCEITO_CIDADES.md). Onde divergir deles, vale este. O [66](66_CONFLITO_NO_NOVO_CONCEITO.md), do Conflito no novo conceito, **saiu do plano**.

## 1. O que o dono pediu (02/01/2027)

- O novo conceito no bairro está interessante.
- Conflito: **a versão 4 (doc 59) é a base, e ele gostou bastante dela**. O que ficou estranho foi o encaixe com o novo conceito (doc 66). O PDF pode ser grande.
- Tropa treinada e criada **só com Democratas**, com **limite de quantidade por patente**, balanceado (ninguém com 300 unidades).
- O que o Alto Comando pode fazer: três esferas (prefeitura, governo do estado, Alto Comando), oito ministérios e imposto dividido em **40% município, 25% estado e 35% Tesouro**, como proposta inicial ajustável.
- Como alguém se torna Alto Comando: **um definido por ele no `.env`**, outros **tornados pela administração**, e **uma parte por eleição**. Prefeitos e governadores ele ainda não definiu.

- **Versão 3:** além da conversa das esferas, chat de **seguidores e amigos**, chat do **esquadrão** e mais visibilidade para os esquadrões e as ações em que ajudam.

## 2. O que muda nos planos anteriores

| Assunto | Antes | Agora |
| --- | --- | --- |
| Custo da tropa | Pão, tábua, aço, máquinas e soldo; compra sem limite (doc 59) | Só Đ |
| Quantidade | Alojamento sem limite (doc 59) | Vagas por patente |
| Marcha | Gasta comida e tábua (doc 59) | Sem custo |
| Encaixe do doc 66 | Medidores, alistamento, fábricas de guerra, combustível | Fora |
| Impostos da cidade (doc 65) | 80/20 | 40/25/35 |

## 3. Propostas nossas, a confirmar

| Patente | Vagas | Por batalha | Pesados |
| --- | --- | --- | --- |
| Soldado | 3 | 1 | 0 |
| Cabo | 5 | 2 | 0 |
| Sargento | 8 | 3 | 0 |
| Capitão | 11 | 4 | 3 |
| General | 15 | 6 | 6 |

Vale para Exército, Marinha e Aeronáutica juntos, e conta quem está em treino ou ferido. Preços, exemplos e contas saem de `scripts/prototipos/textos-unico.mjs`. As outras: o Đ do treino vai para o Tesouro; dar baixa devolve metade; empresas vendem para quem doa ao porta-aviões e à reconstrução; três estados; ministro propõe, Alto Comando autoriza e o jogo paga; administrador do aplicativo e Alto Comando são papéis separados; onze etapas. O resto do Conflito, com o acelerador que vale só no treino, é o do doc 59.

**Cargos do Alto Comando** (páginas 110 a 115): cinco cadeiras. Uma do `.env` (`HIGH_COMMAND_EMAIL`, sem prazo), duas nomeadas (90 dias, com motivo e aceite) e duas eleitas (60 dias, até duas vezes seguidas). Eleição a cada 60 dias: 3 de inscrição, 4 de campanha e 3 de voto. Candidato com 30 dias de cidadania, 15 dias jogados no mês e sem advertência; eleitor com 7 dias. Guerra, trégua, crise e gasto acima de Đ 5.000 pedem três cadeiras.

**Conversas e esquadrões** (páginas 116 a 126): amigo é quem se segue dos dois lados; seguidor manda um pedido, com uma mensagem só, até a pessoa aceitar. Chat só de texto, guardado por 90 dias, com bloqueio, denúncia, filtro do Feed e limite de envio; a equipe só lê o que for denunciado. O esquadrão ganha bandeira e cor, página pública (sem os nomes, que seguem só para o grupo), lugar na obra e na placa, Praça dos Esquadrões em rodízio, sem ranking, e a ação da semana. Prêmio em acelerador, placa e enfeite, nunca em Đ. Viram a etapa 4 das onze.

## 4. Cuidados já vistos

- Hoje todo imposto entra no Tesouro, que também paga renda, salários e prêmios. Dividir pede simulação de 90 dias antes (doc 19).
- O orçamento tem dez contas (`MINISTRIES`, em `packages/shared/src/budget.ts`) e a proposta tem oito ministérios. Não apagar conta com saldo.
- Despesa acima de `budget.large_expense_cents` já pede um segundo administrador: o pedido de investimento parte dessa regra.
- O Ministério da Verdade não vê nem muda o ILC de ninguém (doc 24).
- Chat: o aviso no celular nunca leva nome nem texto (doc 36), e não existe bloqueio de pessoas hoje: ele nasce junto com o chat. Esquadrões: hoje só contam dias completos (doc 34, seção 10), então as outras ações precisam gravar o esquadrão no momento da ajuda.
- O papel de Alto Comando é separado do de admin. O do `.env` deve ser sincronizado no login, como `ADMIN_EMAILS`, e o e-mail nunca entra no repositório.
- A eleição guarda quem votou separado do voto, como o SNPP (doc 23). O art. 41 deixa nomeações e sucessão fora do voto: o texto da Constituição no aplicativo precisa da exceção das cadeiras eleitas.
- O limite de vagas precisa de trava por cidadão no servidor: dois treinos ao mesmo tempo não podem passar do limite.

## 5. Como refazer o PDF

```bash
scripts/prototipos/fotos-unico.sh /tmp/un                       # fotos dos PDFs anteriores (pede pdfimages)
node scripts/prototipos/conflito.mjs /tmp/un m-mapa s-mapa-so s-mobilizar-so s-estaleiro-so
node scripts/prototipos/unico.mjs /tmp/un                       # cenas e telas novas
node scripts/prototipos/pdf-unico.mjs /tmp/un /tmp/plano.pdf    # falha se algum texto passar do rodapé
```

A parte do Conflito está em `unico-conflito.mjs`: ela importa as páginas de `pdf-conflito.mjs` (versão 4) e só troca o que mudou. A geração lista o que ficou de fora e falha se uma página ou um texto trocado sumir.
