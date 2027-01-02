# Nação Digital (ILC)

Repositório da reconstrução do app ILC como **Projeto Nação Digital**: plataforma de simulação nacional da Democracia Gerenciada (universo fictício; Democratas são moeda exclusivamente virtual).

O código do app antigo (ILC Cidadão v1.4.0) foi removido; a construção segue os guias abaixo.

## Documentos

> **Para quem vai desenvolver:** comece por [`CLAUDE.md`](CLAUDE.md), o guia de trabalho, e por [`docs/09_REGISTRO_DE_ACOES.md`](docs/09_REGISTRO_DE_ACOES.md), o histórico de tudo o que foi feito e decidido.

| Arquivo                                                                                        | Conteúdo                                                                                            |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| [`CLAUDE.md`](CLAUDE.md)                                                                       | Guia de trabalho: regras, mapa do código, invariantes, padrões de interface, Git, CI e documentação |
| [`docs/00_ILC_APP_ANTIGO.md`](docs/00_ILC_APP_ANTIGO.md)                                       | Registro do app antigo: dados, regras, integrações, CI, backups e **keystore** (sem migração)       |
| [`docs/01_PROJETO_NACAO_DIGITAL.md`](docs/01_PROJETO_NACAO_DIGITAL.md)                         | Tudo o que foi decidido no planejamento (regras de negócio)                                         |
| [`docs/02_CONTEXTO_DESENVOLVIMENTO.md`](docs/02_CONTEXTO_DESENVOLVIMENTO.md)                   | Stack, arquitetura, invariantes, modelo de dados e segurança                                        |
| [`docs/03_ROADMAP_DESENVOLVIMENTO.md`](docs/03_ROADMAP_DESENVOLVIMENTO.md)                     | Fases de construção, entregas e critérios de saída                                                  |
| [`docs/04_FASE0_SETUP.md`](docs/04_FASE0_SETUP.md)                                             | Setup local, Easypanel, variáveis, OAuth, backup e CI                                               |
| [`docs/05_FASE1_IDENTIDADE_CARTEIRA.md`](docs/05_FASE1_IDENTIDADE_CARTEIRA.md)                 | Fase 1: login, cidadania, Carteira, renda diária e APK                                              |
| [`docs/06_FASE2_MOTOR_RECOMPENSAS.md`](docs/06_FASE2_MOTOR_RECOMPENSAS.md)                     | Fase 2: sessões validadas no servidor, teto diário e renda complementar                             |
| [`docs/07_MUNDO_PILOTO.md`](docs/07_MUNDO_PILOTO.md)                                           | Mundo 3D isométrico, editor de admin e padrão popup → tela completa                                 |
| [`docs/08_DEFESA_SISTEMA_MILITAR.md`](docs/08_DEFESA_SISTEMA_MILITAR.md)                       | Guia do sistema militar e combate (Fase 7) e decisões                                               |
| [`docs/11_DEPLOY_EASYPANEL.md`](docs/11_DEPLOY_EASYPANEL.md)                                   | Guia de deploy no Easypanel: passo a passo, variáveis, primeiro acesso e operação                   |
| [`docs/12_QUIZZES_E_ACADEMIA.md`](docs/12_QUIZZES_E_ACADEMIA.md)                               | Sistema Nacional de Quizzes, Academia, Biblioteca, exames de promoção e Copa                        |
| [`docs/13_OBRAS_E_ACELERADORES.md`](docs/13_OBRAS_E_ACELERADORES.md)                           | Obras com duração real no terreno e aceleradores proporcionais                                      |
| [`docs/14_EMPRESAS_E_MERCADO.md`](docs/14_EMPRESAS_E_MERCADO.md)                               | Empresas (CNE), produção em ciclos e Mercado Nacional                                               |
| [`docs/15_TRIBUTOS.md`](docs/15_TRIBUTOS.md)                                                   | Tributos das empresas: IC na venda, ILE no fechamento diário e demonstrativo                        |
| [`docs/22_ESTADO_ATUAL_DO_APLICATIVO.md`](docs/22_ESTADO_ATUAL_DO_APLICATIVO.md)               | Retrato geral: tudo que o app contempla e o que falta (há também um .docx)                          |
| [`docs/26_SIFT_E_SRMC.md`](docs/26_SIFT_E_SRMC.md)                                             | SIFT (ICF) e SRMC (PMC, graus, certificados)                                                        |
| [`docs/28_FEED.md`](docs/28_FEED.md)                                                           | Feed dos cidadãos (posts, curtidas, comentários, denúncia e moderação)                              |
| [`docs/29_MODELOS_3D.md`](docs/29_MODELOS_3D.md)                                               | Como adicionar modelos 3D de artista (glTF) com otimização                                          |
| [`docs/30_MODELO_GUARDA_CONFLITO.md`](docs/30_MODELO_GUARDA_CONFLITO.md)                       | Como integrar o modelo 3D dos guardinhas no modo Conflito                                           |
| [`docs/31_COPA_DE_INTELIGENCIA.md`](docs/31_COPA_DE_INTELIGENCIA.md)                           | Copa Nacional de Inteligência                                                                       |
| [`docs/32_PROJETOS_NACIONAIS.md`](docs/32_PROJETOS_NACIONAIS.md)                               | Projetos nacionais (metas coletivas)                                                                |
| [`docs/33_CONFLITO.md`](docs/33_CONFLITO.md)                                                   | Conflito: mapa de guerra, comando e serviços militares                                              |
| [`docs/34_PLANO_FIDELIZACAO.md`](docs/34_PLANO_FIDELIZACAO.md)                                 | Plano do dia, próximo passo e plano de fidelização                                                  |
| [`docs/35_LAYOUT_REFINADO.md`](docs/35_LAYOUT_REFINADO.md)                                     | Layout refinado: regras visuais, cores e barra de notificações                                      |
| [`docs/36_AVISOS_NO_CELULAR.md`](docs/36_AVISOS_NO_CELULAR.md)                                 | Avisos no celular (Firebase e navegador) e exportar configurações                                   |
| [`docs/37_EVENTOS_DA_DEMOCRACIA.md`](docs/37_EVENTOS_DA_DEMOCRACIA.md)                         | Eventos da Democracia: agenda, inscrição e convocação                                               |
| [`docs/38_APK_E_PLAY_PROTECT.md`](docs/38_APK_E_PLAY_PROTECT.md)                               | APK, Play Protect e desenvolvedor verificado                                                        |
| [`docs/39_PLANO_JOGO_ESPIOES.md`](docs/39_PLANO_JOGO_ESPIOES.md)                               | Jogo dos espiões: plano, etapas e serviço de salas                                                  |
| [`docs/40_ALPHA_1_0.md`](docs/40_ALPHA_1_0.md)                                                 | Alpha 1.0: valores das etapas, questionário, checklist e simulações                                 |
| [`docs/41_PLANO_NOVOS_MINI_JOGOS.md`](docs/41_PLANO_NOVOS_MINI_JOGOS.md)                       | Plano de novos mini jogos por grau de complexidade (proposta)                                       |
| [`docs/42_ESTRUTURA_NOVOS_MINI_JOGOS.md`](docs/42_ESTRUTURA_NOVOS_MINI_JOGOS.md)               | Seis novos mini jogos: regras, telas em 3D, conferência e dificuldade medida                        |
| [`docs/43_JOGOS_DE_CARREIRA.md`](docs/43_JOGOS_DE_CARREIRA.md)                                 | Dois jogos por carreira: quem joga, XP, dificuldade medida e o que falta                            |
| [`docs/44_SONS.md`](docs/44_SONS.md)                                                           | Sons do app: ambiente, telas, momentos, toques e ajustes                                            |
| [`docs/45_MICROINTERACOES.md`](docs/45_MICROINTERACOES.md)                                     | Review de microinterações, fim de partida e sensação de conquista                                   |
| [`docs/46_PLANO_FUNCIONARIOS_E_PRECOS.md`](docs/46_PLANO_FUNCIONARIOS_E_PRECOS.md)             | Preços, equipe, níveis e habilidades dos funcionários                                               |
| [`docs/47_PLANO_MELHORIAS_EMPRESAS.md`](docs/47_PLANO_MELHORIAS_EMPRESAS.md)                   | Melhorias das empresas: plano por fases (fase 1 programada)                                         |
| [`docs/48_GUIA_DE_CONTINUIDADE.md`](docs/48_GUIA_DE_CONTINUIDADE.md)                           | Guia para uma conversa nova continuar o trabalho                                                    |
| [`docs/49_PLANO_BAIRRO_E_SERVICOS_MILITARES.md`](docs/49_PLANO_BAIRRO_E_SERVICOS_MILITARES.md) | Miniaturas do bairro, aviso de promoção e serviços militares animados                               |
| [`docs/50_REVISAO_DE_UX.md`](docs/50_REVISAO_DE_UX.md)                                         | Revisão da experiência do jogador, atalhos e balões do Mundo                                        |
| [`docs/52_PLANO_BAIRRO_QUE_CRESCE.md`](docs/52_PLANO_BAIRRO_QUE_CRESCE.md)                     | Bairro que cresce: mapa maior, obras, polícia, porto e trem (plano)                                 |
| [`docs/53_ETAPAS_DO_BAIRRO.md`](docs/53_ETAPAS_DO_BAIRRO.md)                                   | Bairro que cresce: etapas, situação e troca do mapa                                                 |
| [`docs/51_MANUTENCAO.md`](docs/51_MANUTENCAO.md)                                               | Manutenção do jogo durante o deploy                                                                 |
| [`docs/54_CONSTITUICAO_E_HINO.md`](docs/54_CONSTITUICAO_E_HINO.md)                             | Constituição para ler em Governo e hino                                                             |
| [`docs/55_FEIRA_NACIONAL.md`](docs/55_FEIRA_NACIONAL.md)                                       | Feira Nacional: mapa de 40 fases, peças, ajudas e dificuldade                                       |
| [`docs/56_BALOES_DA_PRACA.md`](docs/56_BALOES_DA_PRACA.md)                                     | Balões da Praça: 40 fases, fila, especiais, ajudas e o que é comum aos mapas de fases               |
| [`docs/57_PLANO_SERVICOS_DA_CIDADE.md`](docs/57_PLANO_SERVICOS_DA_CIDADE.md)                   | Serviços da cidade: lixo, saúde, ônibus, táxi, aviões por nível e posts do governo (etapas)         |
| [`docs/58_PLANO_CIDADE_POR_BLOCOS.md`](docs/58_PLANO_CIDADE_POR_BLOCOS.md)                     | Cidade com um bloco por cidadão: plano à espera de aprovação                                        |
| [`docs/65_NOVO_CONCEITO_CIDADES.md`](docs/65_NOVO_CONCEITO_CIDADES.md)                         | Novo conceito de jogo aplicado às cidades: plano à espera de aprovação                              |
| [`docs/60_PESQUISA_POR_ABA.md`](docs/60_PESQUISA_POR_ABA.md)                                   | Pesquisa por aba: perguntas, painel da administração e como abrir outra rodada                      |
| [`docs/62_MECANICAS_A_VISTA.md`](docs/62_MECANICAS_A_VISTA.md)                                 | Menu da cidade no Mundo, folha Mais em grupos e trabalho à vista                                    |
| [`docs/63_NIVEIS_DOS_MINI_JOGOS.md`](docs/63_NIVEIS_DOS_MINI_JOGOS.md)                         | Cinco níveis e regras novas dos mini jogos                                                          |
| [`docs/59_PLANO_CONFLITO_INTERATIVO.md`](docs/59_PLANO_CONFLITO_INTERATIVO.md)                 | Conflito mais interativo: plano à espera de aprovação                                               |
| [`docs/66_CONFLITO_NO_NOVO_CONCEITO.md`](docs/66_CONFLITO_NO_NOVO_CONCEITO.md)                 | O Conflito no novo conceito de jogo: plano à espera de aprovação                                    |
| [`docs/67_PLANO_UNICO.md`](docs/67_PLANO_UNICO.md)                                             | Plano único: bairro, Conflito refinado, Alto Comando e ministérios, à espera de aprovação           |
| [`docs/61_PLANO_ABA_GOVERNO.md`](docs/61_PLANO_ABA_GOVERNO.md)                                 | Aba Governo: plano, decisões e etapas, à espera de aprovação                                        |
| [`docs/27_NAVEGACAO.md`](docs/27_NAVEGACAO.md)                                                 | Menu (Início, Mundo, Conflito, Governo, Cidadão, Mais) e Para você hoje                             |
| [`docs/25_HOMOLOGACAO.md`](docs/25_HOMOLOGACAO.md)                                             | Homologação: fila única de decisões e indicações de mérito                                          |
| [`docs/24_JUSTICA_CIVICA.md`](docs/24_JUSTICA_CIVICA.md)                                       | Justiça cívica: ILC, SARC (advertências) e SRR (recursos e reabilitação)                            |
| [`docs/23_SNPP_PARTICIPACAO_POPULAR.md`](docs/23_SNPP_PARTICIPACAO_POPULAR.md)                 | SNPP: votação popular, voto secreto e fila de execução                                              |
| [`docs/21_CARREIRAS_E_XP.md`](docs/21_CARREIRAS_E_XP.md)                                       | Carreiras, XP, Academia (admissão, Quiz Profissional, promoção)                                     |
| [`docs/20_PESQUISA.md`](docs/20_PESQUISA.md)                                                   | Pesquisa e Desenvolvimento (Fase 6, fatia A)                                                        |
| [`docs/19_SIMULADOR_ECONOMIA.md`](docs/19_SIMULADOR_ECONOMIA.md)                               | Simulador de economia offline e relatório da primeira execução                                      |
| [`docs/18_ESTABILIDADE_ECONOMICA.md`](docs/18_ESTABILIDADE_ECONOMICA.md)                       | Estabilidade econômica: inflação por cesta, faixas, alertas e eventos                               |
| [`docs/17_ORCAMENTO_PUBLICO.md`](docs/17_ORCAMENTO_PUBLICO.md)                                 | Orçamento público: ministérios, dotação, despesas e Portal da Transparência                         |
| [`docs/16_PLANO_FASES_5_E_6.md`](docs/16_PLANO_FASES_5_E_6.md)                                 | Guia para qualquer agente: o que falta da Fase 5 e a Fase 6 (Pesquisa) completa                     |
| [`docs/10_MINI_JOGOS.md`](docs/10_MINI_JOGOS.md)                                               | Mini jogos dos prédios: Quiz, Despacho e Memória; conteúdo e admin                                  |
| [`docs/09_REGISTRO_DE_ACOES.md`](docs/09_REGISTRO_DE_ACOES.md)                                 | Registro em ordem de ações, decisões, incidentes e pendências                                       |
| [`docs/referencias/`](docs/referencias/)                                                       | PDFs de origem: compilação completa, reformulação e sistema militar                                 |
| [`docs/prototipo/`](docs/prototipo/)                                                           | Protótipo de telas (19 telas, 6 jornadas)                                                           |
| [`docs/assets/`](docs/assets/)                                                                 | Logo, imagens dos ministérios e capturas de cada fase                                               |

## Código

```
apps/api        Fastify 5 (REST /api)
apps/worker     pg-boss (jobs, backup)
apps/web        React + Vite PWA (+ Android em apps/web/android)
packages/core   domínio: ledger, cidadania, renda (PRBC), carteira
packages/db     Drizzle + migrations
packages/shared regras, dinheiro, env, settings
```

```bash
pnpm install && pnpm -r build && pnpm test
```

## Andamento

- **Fase 0 — Fundação:** pronta e publicada no Easypanel em 18/12/2026 ([guia](docs/11_DEPLOY_EASYPANEL.md)).
- **Fase 1 — Identidade e Carteira:** pronta e no ar ([detalhes](docs/05_FASE1_IDENTIDADE_CARTEIRA.md)); login e início perguntam se a pessoa quer baixar o app.
- **Fase 2 — Motor de recompensas:** pronto ([detalhes](docs/06_FASE2_MOTOR_RECOMPENSAS.md)). Os jogos viram mini jogos do Mundo.
- **Mundo piloto 3D:** aprovado, com editor, popup, telas completas e terrenos dos cidadãos no mapa ([detalhes](docs/07_MUNDO_PILOTO.md)).
- **Mini jogos:** Quiz Diário e Quiz Constitucional (Escola), Despacho (Ministério) e Memória (Museu) jogáveis no Mundo, com banco de conteúdo editável pelo admin ([detalhes](docs/10_MINI_JOGOS.md)).
- **Fase 5 (começo):** aceleradores proporcionais e obras com duração real no terreno, com andaime e casa no mapa ([detalhes](docs/13_OBRAS_E_ACELERADORES.md)).
- **Fase 5 (empresas):** abrir empresa num lote do Estado (fazenda, moinho, padaria), ciclos de produção em tempo real e venda ao Mercado Nacional da população virtual ([detalhes](docs/14_EMPRESAS_E_MERCADO.md)).
- **Fase 5 (tributos):** IC retido em cada venda e ILE sobre o lucro no fechamento diário, com demonstrativo na aba Contas ([detalhes](docs/15_TRIBUTOS.md)).
- **Fase 4c (carreiras e XP):** 5 carreiras, admissão, Quiz Profissional, Biblioteca, missões diárias, exame e promoção ([detalhes](docs/21_CARREIRAS_E_XP.md)).
- **Fase 4c (Copa e projetos):** Copa de Inteligência com pódio e Hall ([detalhes](docs/31_COPA_DE_INTELIGENCIA.md)) e projetos nacionais ([detalhes](docs/32_PROJETOS_NACIONAIS.md)). **4c completa.**
- **Fase 7 (Conflito, 1ª fatia):** mapa de guerra 3D, combate em ciclos, bots, carreira militar e miniaturas do modelo do dono ([detalhes](docs/33_CONFLITO.md)).
- **Pesquisa por aba:** nota de 0 a 10, motivos e ideias depois de 10 dias jogados, no lugar do questionário da Alpha ([detalhes](docs/60_PESQUISA_POR_ABA.md)).
- **Mecânicas à vista:** um botão no Mundo abre a obra e os atalhos da cidade, e o trabalho do dia fica a um toque ([detalhes](docs/62_MECANICAS_A_VISTA.md)).
- **Fase 4d (SNPP):** votação popular em duas etapas, voto secreto, resultados e fila de pesquisas ([detalhes](docs/23_SNPP_PARTICIPACAO_POPULAR.md)).
- **Fase 4b (SARC e SRR):** ILC, casos, advertências, recursos e reabilitação ([detalhes](docs/24_JUSTICA_CIVICA.md)).
- **Fase 4a (Homologação):** fila única de decisões e indicações de mérito ao SRMC ([detalhes](docs/25_HOMOLOGACAO.md)).
- **Fase 4b (SIFT e SRMC):** ICF fiscal e mérito (PMC) com graus e certificados ([detalhes](docs/26_SIFT_E_SRMC.md)). **4b completa.**
- **Fase 3 (Feed, 1ª fatia):** cidadãos postam, curtem, comentam e denunciam; moderação com caso no SARC, stories, posts oficiais, perfil público, seguir pessoas, avisos e filtro ([detalhes](docs/28_FEED.md)).
- **Navegação:** menu novo, aba Cidadão e "Para você hoje" com contadores ([detalhes](docs/27_NAVEGACAO.md)).
- **Fase 6 (pesquisa, fatia A):** árvore, projetos, PP passivo, aceleradores e efeitos reais nas empresas ([detalhes](docs/20_PESQUISA.md)).
- **Fase 5 (simulador):** `pnpm sim` roda dias simulados com bots e confere as invariantes do ledger ([detalhes](docs/19_SIMULADOR_ECONOMIA.md)).
- **Fase 5 (estabilidade):** retrato diário da economia, inflação por cesta, faixas de alerta e eventos econômicos ([detalhes](docs/18_ESTABILIDADE_ECONOMICA.md)).
- **Fase 5 (orçamento público):** ministérios com conta e dotação, despesas com aprovação e Portal da Transparência na aba Governo ([detalhes](docs/17_ORCAMENTO_PUBLICO.md)).
- **Fase 5 (IPI):** 0,5% ao mês sobre imóveis, primeira residência isenta e sem confisco, com comprovantes na Carteira ([detalhes](docs/15_TRIBUTOS.md)).
- **Fase 5 (obras com materiais):** os níveis 2 e 3 do terreno consomem tábua e aço do estoque das empresas ([detalhes](docs/14_EMPRESAS_E_MERCADO.md)).
- **Configuração (admin):** todos os valores do jogo editáveis, com validação e auditoria ([detalhes](docs/06_FASE2_MOTOR_RECOMPENSAS.md#tela-de-configuração-admin)).
- **Fase 5 (funcionários):** contratar funcionários NPC, bônus de produção e folha paga no fechamento diário ([detalhes](docs/14_EMPRESAS_E_MERCADO.md)).
- **Fase 5 (falência):** empresa sem caixa para a folha entra em recuperação e, vencido o prazo, é encerrada com o lote devolvido ao Estado, sem punição ([detalhes](docs/14_EMPRESAS_E_MERCADO.md)).
- **Fase 5 (mercado entre jogadores):** livro de ofertas com preço limite, casamento automático, IC retido e faixa regulada ([detalhes](docs/14_EMPRESAS_E_MERCADO.md)).
- **Negociar com cidadãos:** ofertas para tocar, preço sugerido, prévia da troca e anúncio com prazo ([detalhes](docs/14_EMPRESAS_E_MERCADO.md)).
- **Empresas, melhorias da fase 1:** painel "Vale a pena?", metas com medalhas e ordens canceladas na falência ([detalhes](docs/14_EMPRESAS_E_MERCADO.md)).
- **Fase 5 (população):** a população virtual cresce por dia (4 dias = 1 ano), limita os empregos e move a demanda do Mercado ([detalhes](docs/14_EMPRESAS_E_MERCADO.md)).
- **Fase 5 (setores):** madeireira, serraria, mineradora e siderúrgica, com tábua e aço para as obras ([detalhes](docs/14_EMPRESAS_E_MERCADO.md)).
- **Layout refinado (2.2.0):** aplicado em todas as telas ([detalhes](docs/35_LAYOUT_REFINADO.md)).
- **Avisos no celular (2.3.0):** código pronto, esperando as chaves ([detalhes](docs/36_AVISOS_NO_CELULAR.md)).
- **Eventos da Democracia:** de volta, em Governo ([detalhes](docs/37_EVENTOS_DA_DEMOCRACIA.md)).
- **Feira Nacional:** mapa de 40 fases, peças especiais que combinam, obstáculos, estrelas e ajudas ganhas jogando ([detalhes](docs/55_FEIRA_NACIONAL.md)).
- **Balões da Praça:** mapa de 40 fases, escolha do balão na fila, especiais que se juntam e ajudas ([detalhes](docs/56_BALOES_DA_PRACA.md)).
- **Bairro que cresce:** mapa maior, obras coletivas, chamados da cidade que qualquer cidadão atende, pesquisas que aparecem no mapa, porto com navios e trem de carga, aeroporto com pedidos urgentes, móveis, máquinas e pão especial nas empresas, quartel, teatro e estádio ([detalhes](docs/53_ETAPAS_DO_BAIRRO.md)).
- **Cidade com um bloco por cidadão:** plano em PDF entregue, à espera de aprovação ([detalhes](docs/58_PLANO_CIDADE_POR_BLOCOS.md)).
- **Novo conceito, cidades que vivem:** plano em PDF entregue, à espera de aprovação ([detalhes](docs/65_NOVO_CONCEITO_CIDADES.md)).
- **Conflito mais interativo:** plano em PDF entregue, à espera de aprovação ([detalhes](docs/59_PLANO_CONFLITO_INTERATIVO.md)).
- Próximo: login com Google no APK e o resto da Fase 5. Detalhes no [registro](docs/09_REGISTRO_DE_ACOES.md).
