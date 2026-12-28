# 33 — Conflito: guerra, comando e serviços militares (Fase 7, 1ª fatia)

> **Alpha 1.0 (24/12/2026):** o efetivo da DG vem da população: 1% da população ativa. Onde este texto divergir, vale o [doc 40](40_ALPHA_1_0.md).

Entregue em 22/12/2026. O guia de design é o [doc 08](08_DEFESA_SISTEMA_MILITAR.md). Todos os valores são **ilustrativos** e se ajustam em Perfil → Configuração (`war.*` e `xp.daily_cap_military`).

![Mapa com batalha](assets/conflito/mapa-batalha.png)

## 1. O que existe

- **Mapa de guerra em 3D** (`/conflito`), separado do Mundo: 27 províncias em hexágonos, 6 nações fictícias, 6 terrenos. Arrastar, zoom, girar; tocar abre o popup e, dele, a tela completa.
- **Guerra persistente em ciclos de 30 minutos**, resolvida pelo servidor com ou sem alguém conectado.
- **Quatro tipos de divisão**, dois apoios por divisão, veterania, integridade e organização.
- **Bots** no comando das outras nações, com as mesmas funções de ordem dos jogadores.
- **Carreira militar** (6ª carreira do doc 21): Soldado, Cabo, Sargento, Capitão e General.
- **Serviços militares**, 20, suaves e de risco, com cena animada, ajuda, desafio final e hospital.

## 2. O que cada patente abre

| Patente  | Serviços novos                       | Comando                                        | Visão a partir da capital |
| -------- | ------------------------------------ | ---------------------------------------------- | ------------------------- |
| Civil    | –                                    | –                                              | 1 fronteira               |
| Soldado  | Mantimentos, Manutenção, Acampamento, Cozinha           | –                                              | 1 fronteira               |
| Cabo     | Guarda da base, Patrulha (risco), Rádio, Primeiros socorros    | –                                              | 2 fronteiras              |
| Sargento | Trincheiras (risco), Recrutas, Ponte, Reconhecimento (risco)       | 1 divisão                                      | 3 fronteiras              |
| Capitão  | Resgate (risco), Mesa de operações, Defesas, Evacuação (risco)         | 3 divisões; forma divisões e fortifica         | 5 fronteiras              |
| General  | Revista, Cerimônia, Exercício, Socorro à população (risco)                                  | 6 divisões                                     | mapa inteiro              |

- A promoção segue o doc 21: XP, tempo na patente (em dias e horas), missões, exame e vaga. Pronta, vira contador no menu e abre `/conflito#evolucao`.
- Dono da província, batalha em curso e diário são públicos. **Tropas e defesa fora do alcance não saem do servidor.** Quem comanda também vê em volta da própria divisão.
- **Guerra e trégua são do Alto Comando** (hoje, os admins), como manda o art. 41. Essas decisões vão para a auditoria.

## 3. Combate

Código puro em `packages/shared/src/war/` (`map.ts`, `rules.ts`, `engine.ts`), o mesmo no cliente e no servidor.

- **Força** = atributo × integridade × organização × veterania (+10% por nível) × apoio × suprimento (−30% sem ele).
- **Defesa** soma a guarnição local e multiplica por terreno e fortificação (+20% por nível).
- **Frente:** só 4 divisões de cada lado lutam por ciclo. Ter mais não vence sozinho; o excesso é reserva.
- **Sorte:** ±10% na força do ataque, tirada de uma semente que fica no servidor.
- Divisão com menos de 15% de organização recua; com 5% de integridade ou menos, é desfeita.
- **Conquista:** sem divisões na defesa e com a guarnição abaixo de 15%.
- **Suprimento:** só passa por província própria ligada à capital.
- **Proteções:** capitais não podem ser atacadas; há 24 h de aviso entre a declaração e o primeiro combate; a exaustão chega a 100% e força uma trégua de 4 dias.
- **Offline:** cada ciclo vale pelo horário em que deveria rodar, então atraso do servidor não muda o resultado. Divisão sem ordem por 3 dias volta ao Estado-Maior, que só defende.
- **Aceleradores não têm efeito** em combate, marcha, formação ou hospital.

Ordens: assumir e entregar comando, marchar (ou atacar), recuar, formar divisão, fortificar, declarar guerra e assinar trégua. A tela mostra duração e custo antes.

**Simulação de 90 dias só com bots:** na disposição normal, cerca de 11 guerras, com 0 a 29 batalhas conforme a semente. A batalha típica dura 6 ciclos (3 h). A DG manteve as 7 províncias em todas as rodadas.

## 4. Serviços militares

Quatro por patente ([doc 49](49_PLANO_BAIRRO_E_SERVICOS_MILITARES.md)). Os da patente anterior continuam abertos.

| Patente | Serviço | Duração | XP | Material | Sorteio | Hospital |
|---|---|---|---|---|---|---|
| Soldado | Transporte de mantimentos | 20 min | 10 | 4 | – | – |
| Soldado | Manutenção de equipamentos | 45 min | 18 | 8 | – | – |
| Soldado | Montar acampamento | 30 min | 13 | 6 | – | – |
| Soldado | Cozinha de campanha | 60 min | 21 | 9 | – | – |
| Cabo | Guarda da base | 120 min | 30 | 10 | – | – |
| Cabo | Patrulha de fronteira | 30 min | 30 | 8 | 85% | 2 h |
| Cabo | Posto de rádio | 45 min | 18 | 8 | – | – |
| Cabo | Primeiros socorros | 60 min | 21 | 9 | – | – |
| Sargento | Apoio em trincheiras | 45 min | 45 | 14 | 75% | 4 h |
| Sargento | Instrução de recrutas | 60 min | 21 | 9 | – | – |
| Sargento | Ponte de campanha | 90 min | 26 | 12 | – | – |
| Sargento | Reconhecimento | 40 min | 38 | 10 | 80% | 3 h |
| Capitão | Resgate de comboio | 60 min | 60 | 20 | 65% | 6 h |
| Capitão | Mesa de operações | 60 min | 21 | 10 | – | – |
| Capitão | Reforço das defesas | 90 min | 26 | 14 | – | – |
| Capitão | Evacuação de civis | 50 min | 50 | 16 | 70% | 5 h |
| General | Revista das tropas | 45 min | 18 | 8 | – | – |
| General | Cerimônia da bandeira | 60 min | 21 | 10 | – | – |
| General | Exercício nacional | 120 min | 30 | 14 | – | – |
| General | Socorro à população | 60 min | 60 | 20 | 65% | 6 h |

- **Cena:** enquanto o tempo corre, a pessoa vê o soldado no serviço. A **ajuda**, uma vez por serviço, soma 10% de XP a quem acerta.
- **De risco:** no fim do tempo o servidor sorteia. Passou, abre o desafio do serviço, com 100 s no total: **rota** (3 acertos em 5), **mensagem cifrada** ou **carga do comboio** (3 em 4). É uma chance só. Cada rodada mostra na hora se acertou (doc 10), e quem abandona fica com o que respondeu.
- **Falhar leva ao hospital e só isso:** nunca tira Đ nem XP (decisão do dono, 18/12/2026). A internação impede novos serviços, não o comando.
- **Não paga Đ.** Dá XP militar (teto de 80 por dia) e material bélico para a nação.

![Desafio de rota](assets/conflito/desafio-de-rota.png)

## 5. Evolução (22/12/2026)

![Próximo passo, árvore e celebração](assets/conflito/evolucao.png)

- **Próximo passo:** um cartão no mapa e no Quartel mostra a ação mais útil agora, com um botão. Ordem: alistar, promover, desafio de rota, concluir serviço, gastar ponto, assumir divisão, começar serviço, estudar.
- **Árvore de habilidades:** 3 ramos com 4 habilidades, cada uma com o próprio ícone (`ICONS` em `apps/web/src/conflict/Evolution.tsx`). Um ponto a cada 75 XP militar; o XP não é gasto. Custos por posição: 1, 1, 2 e 2.

| Posição | Logística                         | Resiliência                              | Liderança                                  |
| ------- | --------------------------------- | ---------------------------------------- | ------------------------------------------ |
| 1       | Passo firme: serviços −10% tempo  | Orientação: +4 pontos na chance          | Dar o exemplo: +10% XP                     |
| 2       | Mochila cheia: +25% material      | Primeiros socorros: hospital −25%        | Olhos no horizonte: +1 fronteira de visão  |
| 3       | Mecânica de campo: −10% tempo     | Sangue-frio: +6 pontos na chance         | Marcha forçada: divisões 10% mais rápidas  |
| 4       | Comboio: +50% material            | Recuperação: hospital −25%               | Segundo comando: +1 divisão (de Sargento)  |

- **Sequência:** +5% de XP por dia seguido de serviço, até 25%. O teto diário de XP continua valendo. Perder um dia só zera o bônus.
- **Operação da semana:** meta de todos juntos (40 serviços); cumprida, a nação recebe 150 de material, uma vez.
- **Medalhas:** 9, calculadas do histórico. São reconhecimento: não pagam nada nem dão vantagem.
- **Celebração:** ao concluir um serviço ou ser promovido, a tela mostra XP, ponto novo, medalha e sequência, e oferece repetir em um toque.
- As condições do serviço (habilidades, sequência) são calculadas no servidor e gravadas no início. Regras em `packages/shared/src/war/skills.ts`; valores em `war.progress`.

### Ícones e confirmação

![Serviços, confirmação, evolução e formar divisão](assets/conflito/icones.png)

As telas do Quartel usam ícones com número. Segurar explica; começar serviço, assumir, entregar, recuar, atacar, fortificar, formar, aprender, guerra e trégua passam por uma janela com detalhes e confirmação. Regras no [doc 27](27_NAVEGACAO.md).

## 6. Miniaturas das tropas

As miniaturas vêm do modelo do dono: três patentes em três poses, e o busto na escotilha dos veículos. Quem comanda a divisão a vê com **capa e crista dourada**. Detalhes e como gerar de novo no [doc 30, seção 0](30_MODELO_GUARDA_CONFLITO.md).

![Tropas no mapa](assets/conflito/tropas.png)

## 7. Onde está

| Parte     | Arquivo                                                                                                          |
| --------- | ---------------------------------------------------------------------------------------------------------------- |
| Domínio   | `packages/core/src/war.ts`                                                                                       |
| API       | `GET /war`, `POST /war/orders`, `POST /war/services`, `POST /war/services/finish`, `POST /war/skills`; atividade `militar.rota`      |
| Job       | `war.tick`, a cada 5 min                                                                                         |
| Tabelas   | `war_state` (uma linha, com trava), `war_events`, `war_battles`, `war_orders` (só inserção), `military_services`, `military_skills` (só inserção) |
| Migration | `0034_conflito.sql`, `0035_habilidades.sql`                                                                                              |
| Tela      | `apps/web/src/screens/Conflict.tsx`, `apps/web/src/conflict/`                                                    |

## 8. Decisões tomadas na entrega (o dono pode mudar)

- nomes e número de patentes; o que cada uma abre;
- nomes das províncias e o traçado do mapa; nomes das nações seguem os provisórios do doc 01;
- serviços não pagam Đ;
- habilidades e medalhas: quais são, custo e efeito; medalhas não pagam nada;
- a árvore inteira cabe no XP de um General (1.500), então ninguém precisa de reinício de pontos;
- material bélico e efetivo são recursos da nação, ainda separados da economia dos jogadores e da população virtual;
- o território conquistado fica com quem o controla na trégua;
- a guerra começa sozinha entre bots, que também podem declarar guerra à DG. `war.bot_aggression` = 0 desliga as declarações.

## 9. O que falta na Fase 7

- ligar material e efetivo à produção das empresas (aço, combustível) e à população virtual;
- diplomacia: alianças, tratados, comércio e embargos;
- grupos de soldados comandados por militares;
- modernização das divisões pela pesquisa; força aérea e naval; clima;
- prédios militares no Mundo; notificações de batalha.
