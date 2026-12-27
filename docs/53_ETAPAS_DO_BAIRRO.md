# 53 — Etapas do bairro que cresce

> **Plano aprovado pelo dono em 27/12/2026** ("siga para o plano, pode separar as etapas e refinar"). Valem as 14 decisões do [doc 52](52_PLANO_BAIRRO_QUE_CRESCE.md). Cada etapa é uma entrega própria, com envio à `main` só com o pedido dele.

| Etapa | Entrega | Depende de | Migration | Simulação | Situação |
| --- | --- | --- | --- | --- | --- |
| 0 | Modo de manutenção (conversa própria) | – | – | Não | Na `main` ([doc 51](51_MANUTENCAO.md)) |
| 1 | Mapa novo e mudança grátis | – | `0052` | Não | **Programada** |
| 2 | Bairro vivo | 1 | Sim | Sim | A fazer |
| 3 | Polícia e bombeiros | 2 | Sim | Não | A fazer |
| 4 | Pesquisas no mapa e aviões | 1 | Sim | Não | A fazer |
| 5 | Empresa que cresce | – | Sim | Sim | A fazer |
| 6 | Porto e trem | 2 e 5 | Sim | Sim | A fazer |
| 7 | Quartel, aeroporto e níveis II e III | 3 e 6 | Sim | Sim | A fazer |
| 8 | Móveis e máquinas | 5 | Sim | Sim | A fazer |

**Regra de pronto, para todas:** testes de integração do que mexe com dinheiro ou estoque, telas vistas no navegador, valores no catálogo de `settings`, aviso novo em `PUSH_TOPICS`, documentação e data registrada no doc 40. Etapa que mexe na economia nasce com interruptor desligado, para o dono ligar.

## Etapa 1: mapa novo (programada)

| Conferência | Aviso ao jogador | Escolher o lote | Depois da mudança |
| --- | --- | --- | --- |
| ![Conferência](assets/bairro-novo/conferencia.jpg) | ![Aviso](assets/bairro-novo/aviso.jpg) | ![Escolher](assets/bairro-novo/escolher.jpg) | ![Mudou](assets/bairro-novo/mudou.jpg) |

- **Mapa:** `WORLD_SIZE` passou a 50. O bairro inicial tem 106 lotes, com três quadras novas de 25: Moradia nova, Recepção e Empresas. Hidrantes e postes da calçada são desenhados sozinhos ao longo das ruas, sem ocupar lote. As tampas de esgoto entram com a obra da rede, na etapa 2.
- **Lugares guardados:** `RESERVED_SITES`, em `world.ts`, marca onde entra cada obra. Ninguém põe lote ali (`RESERVED`).
- **Troca:** `planGrowth` (puro, em `world-template.ts`) decide; `growWorld` executa numa transação só, com a trava 727002 e isolamento `repeatable read`.
  - **O que o admin montou fica.** Só saem a borda de árvores antiga, árvores no caminho e lotes vazios em lugar guardado. É mais cuidadoso que o plano, que refazia tudo o que é público.
  - Lote com dono mantém o id. Só muda de lugar o que está numa obra futura ou numa rua nova: vai para a Recepção. Sem espaço para todos, a troca não começa (`RECEPTION_FULL`).
  - A conferência compara terrenos, obras, empresas, produções abertas, estoque e anúncios antes e depois. Diferença desfaz tudo.
  - O mapa anterior fica em `world_versions.snapshot`, e a auditoria guarda o de e o para. Não há botão de desfazer.
- **Mudança do jogador:** `plots.free_moves` começa em 1 para cada terreno e empresa, e a troca devolve a quem já usou. `moveLot` troca só o lote do terreno.
- **Aviso:** assunto novo "Seu terreno" e uma janela única ao abrir o Mundo.
- **Corrigido junto:** o lote de uma empresa encerrada aparecia como terreno esperando lugar e podia ocupar outro lote.

| Rota | Quem | O que faz |
| --- | --- | --- |
| `POST /world/plots/move` | cidadão | Muda `{ cnp, objectId }` para um lote livre, uma vez grátis |
| `GET /admin/world/growth` | admin | Conferência, sem gravar nada |
| `POST /admin/world/growth` | admin | Faz a troca, uma vez só |

**Para pôr no ar:** backup recente, ligar a manutenção (doc 51), deploy de `ilc-api`, `ilc-worker` e `ilc`, conferir e trocar em Mundo, Construir, **Conferir a troca**, e reabrir o jogo. Até a troca, o mapa de hoje aparece com um gramado vazio ao lado.

## Etapa 2: bairro vivo

- **Tabelas:** `town_works` (obra, situação, material e trabalho pedidos, verba, datas), `town_work_gifts` (entrega de material, só inserção, chave idempotente), `town_work_days` (um por cidadão e dia), `town_days` (retrato diário dos atributos, só inserção) e `town_votes` (voto secreto, como no SNPP).
- **Settings:** `town.open`, `town.attributes` (faixas e efeito), `town.works` (as 20 obras, com material, dias e habitantes) e `town.vote_days`.
- **Regras puras em `shared/town.ts`:** conta dos seis atributos, fase do bairro e bônus de produção.
- **Produção:** o bônus entra na soma de `startRun` e fica gravado no ciclo.
- **Entrega de material:** estoque da empresa sai, a verba do ministério paga pelo preço do Mercado Nacional, com IC. Trava na ordem produto, empresa, obra.
- **Job:** `town.tick`, a cada 10 minutos: fecha votação, conclui obra, põe o prédio no mapa em `RESERVED_SITES` e grava o retrato do dia.
- **Telas:** Bairro (atributos e fase), Obra (o que falta, Entregar, Trabalhar), Votação e lista de obras no admin.
- **Mapa:** sete prédios, canteiro da obra, tampas de esgoto e placa com quem ajudou.
- **Decidir na etapa:** o dia de trabalho conta na obra do bairro ou no projeto nacional, à escolha da pessoa.

## Etapa 3: polícia e bombeiros

- Duas carreiras em `CAREERS`, com admissão, quiz, exames, Biblioteca, habilidades e dois jogos cada. As perguntas dos exames nunca vão para o repositório público.
- **Tabela:** `town_incidents` (tipo, lugar, prazo, situação, quem atendeu). Atendimento no motor de atividades, com teto de XP.
- Delegacia no lugar do posto do xerife e Corpo de Bombeiros, com viatura, caminhão e ambulância andando até a ocorrência.
- Testes que garantem: ocorrência nunca altera casa, empresa, produção nem saldo; polícia não tem ação sobre outro jogador.

## Etapa 4: pesquisas no mapa e aviões

- `shared/tech-props.ts`: cada uma das 37 tecnologias com peça, lugar e texto. O mapa lê `unlocked_technologies`.
- **Tabela:** `town_banners` (texto, período, quem criou) para as faixas do admin, com auditoria. Avisos do jogo saem de fatos já gravados.
- Um avião por vez, no máximo a cada 5 minutos; nada no modo economia nem com movimento reduzido.

## Etapa 5: empresa que cresce

- **Tabela:** `company_stages` (empresa, atividade, situação, datas). O índice de um ciclo aberto passa a ser por empresa e etapa; a migration cria a primeira etapa de cada empresa de hoje.
- **Settings:** `cne.expansions` (preço e horas) e `cne.expansions_open`.
- Revisar tudo o que assume uma atividade por empresa: funcionários, Automático, painel "Vale a pena?", metas, falência e ILE.
- Tela: aba Produção com as etapas em linha e o destino do que é produzido (guardar, usar na próxima ou vender).

## Etapa 6: porto e trem

- As sete obras de Cidade que faltam, menos as da etapa 3.
- **Contas e tabelas:** conta `trade_fund`, `export_orders`, `export_loads` e `train_trips`. A abertura do fundo sai da Reserva, com lançamento próprio.
- **Settings:** `trade.open`, `trade.daily_limit_cents`, `trade.ship` e `trade.train`.
- **Jobs:** `trade.tick` abre e fecha navios; `train.run` às 8h, 14h e 20h.
- Importações entram junto, porque são a única reposição do fundo.

## Etapa 7: quartel, aeroporto e níveis

- Quartel com `opens` para o Conflito, teatro, estádio e aeroporto.
- Cinco pesquisas novas em `SEED_TECHS` e o nível de cada prédio em `town_works.level`. Níveis II e III mudam a peça no mapa e o limite de navios, de voos e de prazo.

## Etapa 8: móveis e máquinas

- Produtos novos em `PRODUCTS`, com migration que completa os mapas já gravados em `settings`.
- Preços e demanda só depois do simulador.
