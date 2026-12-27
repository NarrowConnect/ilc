# 47 — Plano técnico: melhorias das empresas

> **Situação (27/12/2026): fase 1 programada, com a correção da falência, e enviada à `main`. Da fase 2, a validade das ordens também foi feita. O resto das fases 2 a 6 espera a resposta do dono.** A versão em linguagem simples, com os desenhos das telas, é o PDF [`Melhorias_das_empresas.pdf`](prototipo/Melhorias_das_empresas.pdf).
>
> Nomes de tabelas, colunas, chaves e rotas **novas** são propostas. As que já existem estão citadas com o arquivo. Todo valor novo entra em `settings` como `ilustrativo`.

## 1. Resumo e ordem

| Fase | Melhoria                                | Tamanho | Mexe na economia | Migration | Depende de                        |
| ---- | --------------------------------------- | ------- | ---------------- | --------- | --------------------------------- |
| 1    | 2. Metas e medalhas                     | Pequeno | Não              | Não       | –                                 |
| 1    | 3. Painel "Vale a pena?"                | Pequeno | Não              | Não       | –                                 |
| 2    | 6. Ordens com validade e histórico      | Pequeno | Pouco            | Sim       | –                                 |
| 2    | 10. Encerrar por vontade própria        | Pequeno | Pouco            | Sim       | –                                 |
| 3    | 4. Empresa que evolui no mapa           | Médio   | Não              | Sim       | –                                 |
| 4    | 1. Encomendas                           | Médio   | Sim              | Sim       | Simulação                         |
| 5    | 5. Contratos entre empresas             | Grande  | Sim              | Sim       | 6 (histórico para sugerir preço)  |
| 5    | 7. Vitrine                              | Médio   | Não              | Sim       | 2 (medalhas) e 4 (aparência)      |
| 6    | 8. Marcenaria e máquinas                | Médio   | Sim              | Talvez    | Simulação e preços aprovados      |
| 6    | 9. Cidadão empregado                    | Grande  | Sim              | Sim       | IR (F5-3), antifraude e simulação |

Os números das melhorias são os da lista apresentada ao dono. A regra da Alpha ([doc 40](40_ALPHA_1_0.md)) pede que nada novo entre antes do fim dos 7 dias de teste. A recomendação é abrir exceção só para a fase 1, que apenas lê dados existentes.

**Fica de fora por enquanto:** manutenção diária (Q5.6). Ela tiraria dinheiro das empresas logo depois do reajuste.

## 2. Regras que valem para todas

1. Todo Đ passa por `transfer()` com chave de idempotência. Todo produto passa por `moveStock()`, também com chave.
2. Ordem das travas, para não haver impasse: produto (`lockProduct`), depois jogador, depois empresa (`lockCompany`). Duas empresas na mesma operação são travadas em ordem de `id`. É a ordem que `placeOrder` já usa.
3. Dinheiro prometido não pode ser gasto duas vezes. O caixa livre continua sendo saldo − reserva de tributos − compras em aberto. As fases 4 e 5 acrescentam parcelas a essa conta num lugar só.
4. Trabalho agendado é retomável: rodar duas vezes ou depois de uma queda não paga nem entrega em dobro.
5. O servidor calcula preços, prazos e recompensas. A tela só mostra.
6. Colunas novas que expõem a empresa nascem privadas.
7. Cada fase sai com testes de integração, conferência em 320 e 384 px e `pnpm sim` quando mexe na economia.

## 3. Fase 1

### 3.1 Metas e medalhas (melhoria 2)

**Reaproveita:** `CIVIL` e `ACHIEVEMENT_AREAS` (`packages/shared/src/achievements.ts`), as medições de `packages/core/src/achievements.ts`, `POST /medals/share` e a tela `/medalhas`. A área `producao` já tem `empreendedor` e `produtor`.

**Novas medalhas, todas da área `producao`:**

| Id (proposto)      | Medida nova         | Meta      | Fonte                                                     |
| ------------------ | ------------------- | --------- | --------------------------------------------------------- |
| `forno_aceso`      | `runs` (já existe)  | 100       | `production_runs` concluídos                              |
| `dez_mil`          | `unitsProduced`     | 10.000    | `stock_entries` de produção                               |
| `vendas_10k`       | `salesCents`        | 1.000.000 | `npc_market_trades` e `market_trades` (Đ10 mil, em centavos) |
| `pequena_empresa`  | `companyLevel`      | 2         | maior `companies.level` da pessoa                         |
| `grande_empresa`   | `companyLevel`      | 4         | idem                                                      |
| `primeiro_mestre`  | `masters`           | 1         | `company_staff` com o máximo de habilidades               |
| `equipe_mestre`    | `masters`           | 2         | equipe completa do nível I formada por Mestres            |

- As medidas são da **pessoa**, somando as empresas dela, inclusive as encerradas. Assim, falir não apaga medalha.
- As medalhas são **recalculadas a cada consulta**, sem registro da conquista (conferido em `achievements.ts`). Por isso a medida não pode cair. `masters` conta também os dispensados, e o nível fica na linha da empresa encerrada. Só `equipe_mestre` pode cair, ao dispensar alguém ou subir de nível: conta as pessoas treinadas até Mestre pela empresa, com meta igual às vagas do nível I (2).
- **Tela:** bloco "Metas" na aba Informações da empresa, com as quatro mais próximas por fração concluída, e a lista completa numa janela. A comemoração usa `FinaleView` e `celebrate()`.
- **Não paga Đ nem acelerador.**
- **Testes:** cada medida com zero, um a menos e a meta exata; empresa encerrada; compartilhar uma vez só.

### 3.2 Painel "Vale a pena?" (melhoria 3)

**Reaproveita:** `company_statements`, `companySales()` (custo médio das últimas compras), `CompanyView` (`nextLevel`, `nextOutputQty`) e a prévia de venda.

- **Regra pura** em `packages/shared/src/worth.ts`, com testes: `unitMargin`, `compareSales` e `paybackDays`.
- **Rota:** `GET /companies/:id/worth`, só para o dono.
- **Contas:**
  - lucro de 7 dias = soma de `resultCents` − `ilePaidCents` dos dias fechados;
  - sobra por unidade = preço pago pelo Mercado sem o IC − insumo por unidade;
  - retorno do nível = custo ÷ (lucro médio diário × (fator novo ÷ fator atual − 1)).
- **Quando não há base:** com menos de 3 dias fechados, ou lucro médio zero ou negativo, a tela diz o que falta em vez de mostrar um prazo.
- **Limite da conta:** ela supõe que o Mercado compra a produção a mais. Se a demanda do dia já acabou nesta semana, a tela avisa.
- **Venda a cidadãos** aparece como "até", porque depende de comprador.

### 3.3 Como ficou no jogo (27/12/2026)

Detalhe em [doc 14](14_EMPRESAS_E_MERCADO.md), seções 6 e 13. **Decisões tomadas na entrega (o dono pode mudar):**

- **Atalhos no topo da empresa**, visíveis em todas as abas, em vez de um bloco na aba Informações, que a empresa não tem.
- **"Primeiro Mestre" mede os treinos** do funcionário mais avançado (`staffLevel`, meta 3), para o progresso andar. "Equipe mestre" virou "Dupla de Mestres", porque conta pessoas treinadas, não a equipe de hoje.
- **A comemoração espera a pessoa abrir as Metas**, para não disputar a tela com o recibo da venda. Usa `celebrate()` sem `FinaleView`, que é feita para estrelas e pontos de partida.
- **O lucro desconta o ILE calculado**, não o pago: desde a Alpha ele só é cobrado no fim do período, e ignorá-lo deixaria o prazo otimista.
- **Ordens presas de falências antigas são acertadas sozinhas**, com pagamento ao dono.

## 4. Fase 2

### 4.1 Ordens com validade e histórico (melhoria 6)

> **Validade e avisos feitos em 27/12/2026** ([doc 14](14_EMPRESAS_E_MERCADO.md), seção 15). Falta o histórico de preços por dia.

**Banco:** `market_orders.expires_at` (nula = até vender ou cancelar) e o estado `expirada`. Índice parcial em `expires_at` para ordens abertas.

- `placeOrder` recebe `validDays` (1, 3, 7 ou nulo) e o servidor calcula a data. Opções em `market.order_valid_days`, `[1, 3, 7]`.
- `expireOrders()` roda na fila `market` do worker, em lotes, reaproveitando a devolução de `cancelOrder`: venda devolve a reserva do estoque; compra só deixa de comprometer caixa.
- O casamento ignora ordem vencida mesmo que o job ainda não tenha passado.
- **Histórico:** `GET /market/:product/history?days=14`, com preço médio ponderado, mínimo, máximo e quantidade por dia, mais os últimos 20 negócios. Nunca devolve o nome das empresas.
- **Aviso no celular** "Seu anúncio terminou": usa um assunto existente ou entra em `PUSH_TOPICS`.
- **Testes:** vencer com execução parcial; vencer e cancelar ao mesmo tempo; ordem vencida não casa; job repetido.

### 4.2 Encerrar por vontade própria (melhoria 10)

**Reaproveita:** `liquidateCompany` (`packages/core/src/companies.ts`), que hoje conclui os ciclos, dispensa a equipe, vende o estoque com deságio, cobra o ILE, devolve o caixa e libera o lote.

- `liquidateCompany` ganha o motivo (`insolvencia` ou `voluntario`), para o texto do evento e para a devolução do lote.
- **Defeito encontrado ao planejar (por leitura do código, ainda sem teste; confirmado e corrigido em 27/12/2026):** a falência não cancela as ordens abertas da empresa. O produto reservado numa venda fica de fora da liquidação, e a ordem continua na fila do Mercado depois do encerramento. Vale para hoje, então a correção deve ir **junto com a fase 1**, sem esperar esta melhoria.
- **Cuidado na correção:** as ordens travam produto antes de empresa, e a liquidação já segura a empresa. Fechar as ordens numa etapa anterior, com as travas na ordem certa, e fazer o casamento ignorar empresa encerrada.
- **Antes de encerrar** também é acertada a folha do dia.
- **Devolução do lote:** `cne.close_lot_refund_pct` (50) sobre o que foi pago, saindo do Tesouro, que recebeu a compra. Só no encerramento voluntário.
- **Espera:** `cne.reopen_wait_days` (7), contada de `companies.closed_at` (coluna nova).
- **Rotas:** `GET /companies/:id/close` (prévia com todos os valores) e `POST /companies/:id/close`. O envio leva o total mostrado; se mudou, a API devolve `409` com a prévia nova.
- **Bloqueios:** empresa em recuperação segue o caminho da falência. Encomenda ou contrato em aberto é encerrado antes, sem multa.
- **Tela:** ação no fim da aba Editar, com tela completa e `ConfirmButton`.
- **Testes:** soma das partidas igual a zero; prévia igual ao resultado; abrir e fechar em sequência nunca dá ganho; duplo envio.

## 5. Fase 3: empresa que evolui no mapa (melhoria 4)

O nível já chega ao cliente: `mapCompanies()` devolve `level`, `producing` e `mine`. Em `apps/web/src/world/scene.ts`, o modelo é escolhido só pela atividade.

- **Modelos:** `modelGeometry` passa a aceitar a variante por nível em três estágios (I–II, III–IV, V). São 7 atividades × 3 = 21 geometrias, das quais 7 já existem. Os estágios somam peças ao modelo atual, sem redesenhar.
- **Desempenho:** a geometria continua em cache por (tipo, estágio) e com as cores nos vértices. Meta: no máximo o dobro dos triângulos do modelo atual no estágio V, medido com 50 empresas à vista num celular simples.
- **Letreiro:** uma textura por empresa sai caro. O nome aparece só nas empresas próximas da câmera, com limite de 12 texturas reaproveitadas.
- **Movimento:** pessoas na porta e fumaça só com `producing`, desligadas com movimento reduzido.
- **Aparência:** coluna `companies.style` (jsonb, nula = padrão), validada por regra pura em `packages/shared/src/company-style.ts`, no modelo de `plot-style.ts`: cor da placa e até dois enfeites, livres ou liberados por nível. Rota `PUT /companies/:id/style`.
- **Tela:** "Aparência" no popup do prédio e na aba Editar.
- **Testes:** enfeite bloqueado é recusado pelo servidor; todas as variantes geram geometria válida e dentro do lote.

## 6. Fase 4: encomendas (melhoria 1)

### 6.1 Regras

| Regra               | Proposta                                                                                       |
| ------------------- | ---------------------------------------------------------------------------------------------- |
| Quem pede           | População (`npc_fund`) e ministérios (orçamento)                                               |
| Quantidade          | De 1 a 3 dias de produção da empresa, arredondada                                              |
| Prazo               | 2, 3 ou 5 dias                                                                                 |
| Preço da população  | 10% acima do que o Mercado paga: pão a Đ1,2155 em vez de Đ1,105                                |
| Preço do governo    | Preço de referência: pão a Đ1,30                                                               |
| Entrega             | Em partes; cada parte é paga na hora, com IC                                                   |
| Prazo vencido       | Expira; o que já foi entregue continua pago; sem multa                                         |
| Limite              | 1 encomenda ativa por empresa e no máximo 3 ofertas por vez                                    |
| Demanda             | A quantidade da população **sai da demanda do dia** do produto, sem somar demanda nova         |

Exemplo: 300 pães rendem Đ370,50 líquidos do governo, Đ346,42 da população e Đ314,92 no Mercado.

### 6.2 O dinheiro do governo é pouco

Na simulação de 45 dias com 20 jogadores (doc 46), os tributos somaram Đ21.528, cerca de Đ14.350 em 30 dias. Metade disso, Đ7.176, paga 18 encomendas brutas de Đ390 (19 pelo valor líquido, já que o IC volta ao Estado). Por isso:

- o governo só abre encomenda com dotação **já distribuída** ao ministério e reserva o valor ao publicar;
- o teto é `orders.gov_tax_share_pct` (50) dos tributos dos últimos 30 dias;
- sem dotação, só aparecem as encomendas da população.

### 6.3 Estrutura

- **`supply_orders`:** pedinte (`populacao` ou ministério), produto, quantidade, entregue, preço, prazo, estado (`oferta`, `aceita`, `concluida`, `expirada`), empresa, datas.
- **`supply_deliveries`** (append-only, com trigger): encomenda, quantidade, valor, imposto, lançamento.
- **Core:** `packages/core/src/supply.ts` com `offerSupplyOrders`, `acceptSupplyOrder`, `deliverSupplyOrder` e `expireSupplyOrders`.
- **Pagamento do governo:** usa a mesma base de `payExpense`, para aparecer no Portal da Transparência. `requestExpense` exige um autor humano e limite de valor; a encomenda precisa de uma entrada própria, com a reserva aprovada pelo admin por período, não por pedido.
- **Rotas:** `GET /companies/:id/supply`, `POST /supply/:id/accept`, `POST /supply/:id/deliver`.
- **Worker:** ofertas e vencimentos na fila `market`.
- **Configuração:** `orders.enabled`, `orders.population_bonus_pct`, `orders.gov_tax_share_pct`, `orders.deadline_days`, `orders.max_offers`.
- **Riscos:** duas empresas aceitarem a mesma oferta (`FOR UPDATE`); entrega repetida (chave por tentativa); recusar até vir uma oferta melhor (a lista só muda na virada do dia).
- **Simulação:** 20 e 90 jogadores, 45 dias. Aprovar se o saldo do fundo não cair mais rápido que hoje e nenhuma empresa ganhar mais que 15% acima do caso sem encomendas.

## 7. Fase 5

### 7.1 Contratos entre empresas (melhoria 5)

- **Tabelas:** `supply_contracts` (vendedora, compradora, produto, quantidade por dia, preço, início, dias, faltas, estado) e `contract_deliveries` (append-only, única por contrato e dia).
- **Fluxo:** proposta → aceite do outro dono → entrega diária → fim. Qualquer lado encerra com um dia de aviso, sem multa.
- **Entrega:** job diário. Trava produto e as duas empresas em ordem de `id`, move o estoque, transfere o valor e cobra o IC da vendedora. Se faltar estoque ou caixa livre, registra a falta e pula o dia. Três faltas encerram o contrato.
- **Ordem do dia:** entregar **antes** de iniciar os ciclos do Automático, para o insumo do dia já estar no depósito.
- **Contra abuso:** preço dentro da mesma faixa de `priceBandError`, recalculada **a cada entrega** (fora da faixa, o dia é pulado e os donos são avisados); proibido entre empresas do mesmo dono; quantidade diária limitada à capacidade da compradora; alerta ao admin quando duas contas só negociam entre si.
- **Limite:** `contracts.max_per_company` (3). `limits.contracts_paid_per_day` e `rewards.contract` são dos contratos de **cidadão** e não se misturam com estes.
- **Rotas:** `POST /contracts`, `POST /contracts/:id/accept`, `POST /contracts/:id/end`, `GET /companies/:id/contracts`.
- **Testes:** entrega duplicada; job atrasado dois dias; caixa comprometido com ordens; empresa encerrada no meio.

### 7.2 Vitrine (melhoria 7)

- `companies.public_page` (booleano, começa **falso**) e `company_likes` (única por empresa e pessoa).
- `GET /companies/public/:id` devolve só nome, CNE, atividade, nível, aparência, equipe (rosto e nível), medalhas e curtidas. **Um teste garante que caixa, lucro, estoque e vendas nunca aparecem.**
- O dono aparece com o nome público, respeitando a privacidade do perfil.
- Curtida não paga nada. Quem bloqueou ou foi bloqueado no Feed não interage.
- Divulgação no Feed e no grupo usa os caminhos que já existem.

## 8. Fase 6

### 8.1 Marcenaria e máquinas (melhoria 8)

- Produtos `movel` e `maquina`; atividades `marcenaria` (tábua → móvel) e `fabrica_maquinas` (aço → máquina). Hoje a cadeia do pão tem três passos, e as da madeira e do aço, só dois.
- **Onde mexer:** `PRODUCT_IDS`, receitas, preços, demanda, categorias, cesta de inflação, modelos 3D e retratos dos funcionários. Atividade nova exige valor em todos os mapas de `settings`; um teste percorre os mapas e falha se faltar algum.
- **Móvel:** vendido à população e usado como enfeite do terreno.
- **Máquina:** comprada por outras empresas. Reduz o ciclo por 30 dias, sem somar com outra máquina e respeitando o piso de tempo que já vale para a Rapidez. É gasta: sai do estoque ao ser instalada.
- **Preços:** calculados para render de Đ75 a Đ95 por dia no nível I sem equipe, a mesma régua do doc 46, e conferidos no simulador.

### 8.2 Cidadão empregado (melhoria 9)

A conta que decide o desenho: um funcionário comum acrescenta cerca de **Đ24** de lucro por dia numa padaria nível I. Pagar Đ30 a um cidadão só vale a pena se ele acrescentar mais que isso. Com o dobro da produção, ele acrescenta cerca de Đ47, e o dono fica com cerca de Đ17.

- **Vaga:** ocupa uma das vagas existentes (`cne.max_staff_by_level`). Salário por turno escolhido pelo dono, de Đ10 a Đ40 (`jobs.wage_range_cents`).
- **Turno:** um mini jogo por dia, com a sessão, a seed e o tempo mínimo do motor de atividades. Sem turno, não há salário nem bônus.
- **Pagamento:** caixa da empresa → cidadão, com IR na fonte (F5-3). O valor é reservado ao abrir o turno. Não é recompensa do Estado, então fica fora do teto diário de Đ300, mas tem o próprio limite: um turno por dia.
- **Contra contas falsas:** um emprego por cidadão; conta com 7 dias ou mais; a pessoa não trabalha na própria empresa; troca de emprego com espera de 3 dias; alerta quando várias contas trabalham só para o mesmo dono.
- **Tabelas:** `job_openings`, `job_contracts` e `job_shifts` (append-only).
- **Privacidade:** o dono vê o nome público e os turnos; não vê telefone, e-mail nem saldo.
- Precisa de simulação própria e de revisão de segurança antes de abrir.

## 9. Decisões para o dono

| Nº  | Decisão                | Recomendação                                                                 | Resposta |
| --- | ---------------------- | ---------------------------------------------------------------------------- | -------- |
| 1   | Por onde começar       | Fase 1 já; as outras depois dos 7 dias de teste                              | Fase 1 já (27/12/2026) |
| 2   | Medalhas da empresa    | Só reconhecimento, sem Đ                                                     |          |
| 3   | Encomenda da população | 10% acima do que o Mercado paga, dentro da demanda do dia                    |          |
| 4   | Encomenda do governo   | No máximo metade dos tributos dos últimos 30 dias                            |          |
| 5   | Encerrar a empresa     | Devolver metade do lote e esperar 7 dias para abrir outra                    |          |
| 6   | Aparência              | De graça, com enfeites liberados pelo nível                                  |          |
| 7   | Vitrine                | Desligada até o dono da empresa publicar                                     |          |
| 8   | Cidadão empregado      | Produz o dobro de um funcionário comum; de Đ10 a Đ40 por turno, um por dia   |          |

## 10. Como refazer o PDF

```bash
node scripts/prototipos/empresas.mjs <pasta>     # telas e cenas 3D em PNG
node scripts/prototipos/pdf-empresas.mjs         # monta o PDF com docs/assets/melhorias-empresas/*.jpg
```

Os textos ficam em `scripts/prototipos/textos-empresas.mjs`. As telas usam os componentes do próprio aplicativo; os valores são de exemplo, calculados com os preços e a produção de hoje.
