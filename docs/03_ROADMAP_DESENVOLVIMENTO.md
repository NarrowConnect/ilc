# Nação Digital — Roadmap de desenvolvimento

> Plano de execução da reformulação do app ILC. Combina o roadmap do plano técnico (fases 0–6) com o roadmap integrado da compilação (fases 0–7).
> Regras de negócio: `01_PROJETO_NACAO_DIGITAL.md`. Stack e invariantes: `02_CONTEXTO_DESENVOLVIMENTO.md`.
>
> O roadmap é **indicativo**: não fixa datas nem compromissos de lançamento, e a versão completa **não deve ser anunciada como já implementada**.

---

## Visão geral

| Fase | Nome | Entrega principal | Critério de saída |
|---|---|---|---|
| 0 | Fundação | Monorepo, infraestrutura, segurança, design system | Deploy no Easypanel; OTP chegando no WhatsApp; servidor recusa subir sem segredos |
| 1 | Identidade e Carteira | Login, onboarding, Carteira Nacional, ledger, renda básica | Cadastro completo em Android e iPhone; Đ500 + terreno; renda diária caindo; extrato correto |
| 2 | Motor de recompensas | Partidas validadas no servidor, teto econômico, renda complementar, painel de economia (os jogos viram mini jogos do Mundo) | Partida → recompensa → renda complementar → extrato, sem fraude possível pelo cliente |
| 3 | Feed e comunidade | Feed com stories, publicações oficiais, moderação | Postar, comentar, denunciar; curtidas não afetam indicadores |
| 4 | Governo, ILC 2.0 e carreiras | SARC, SIFT, SRMC, SRR, Homologação, Academia, carreiras, SNPP | Admissão e promoção de ponta a ponta; advertência → recurso → decisão; votação em duas etapas |
| 5 | Mundo e economia produtiva | Mapa 3D isométrico (piloto pronto), terrenos, mini jogos, empregos, empresas, mercado, tributos, orçamento | Economia fecha sem inflação descontrolada em simulação de 30 dias |
| 6 | Pesquisa e desenvolvimento | Árvore nacional, PP, projetos, efeitos | Primeira tecnologia desbloqueada pela fila nacional e aplicando efeito |
| 7 | Defesa e diplomacia | Combate híbrido em ciclos, divisões, recrutamento, províncias, logística, nações bot e diplomacia | Batalha resolvida em ciclos com o jogador offline, relatório e suprimentos corretos |
| 8 | Vida própria e economia avançada | Bots/NPCs, eventos recorrentes, bolsa, financiamentos, comércio exterior, crises | Plataforma ativa sem intervenção diária |

**Notas sobre a ordem:**
- **O Mundo é o jogo principal** (decisão de 17/12/2026). Os jogos do app antigo (Quiz da Constituição, Memória dos Emblemas, Despacho de Processos) não serão portados como estão: viram mini jogos dentro do Mundo, num formato ainda em discussão. Por isso a Fase 2 entregou só o motor de recompensas, que os mini jogos vão usar.
- **Jogos antes do Feed** (a compilação recomenda), para testar a economia cedo. O Feed vem logo depois porque reaproveita o Diário Oficial atual.
- **Fases 2 e 3** podem correr em paralelo se houver duas frentes.
- **Protótipo inicial:** fases 0–2 mais os primeiros mini jogos do Mundo.

---

## Fase 0 — Fundação

**Objetivo.** Base técnica, legal e de segurança testada, antes de qualquer funcionalidade.

**Entregas**
- [x] Monorepo TypeScript (`apps/web`, `apps/api`, `apps/worker`, `packages/db`, `packages/shared`) com lint, format e Vitest.
- [x] Fastify + zod + helmet + CORS por lista + rate limit; `/health`.
- [x] Postgres + Drizzle: migrations, seed de `settings` com os parâmetros da compilação (todos editáveis).
- [x] pg-boss no worker, com um job de exemplo e painel de status (batimento em `/api/health`).
- [x] Integrações: R2 (upload assinado + sharp → WebP), WAHA (envio de teste), Resend.
- [x] Easypanel: serviços `web`, `api`, `worker`, `postgres`, `waha` (no ar em 18/12/2026, projeto `gbptsaln`); **deploy manual** (botão Deploy), sem Auto Deploy.
- [x] CI: build, testes, imagens Docker; backup `pg_dump` → R2 criptografado. *(APK volta na Fase 1 com o Capacitor.)*
- [x] Guarda de segredos: o servidor **falha ao iniciar** sem `JWT_SECRET`, `DATABASE_URL` etc.
- [x] Design system: tokens do app antigo (ver 02, seção 8), fontes, ícones Lucide, componentes base (Card, Button, Pill, ProgressBar, Tabs, Sheet, Toast), baseados em `docs/prototipo/` e nos assets de `docs/assets/`.
- [ ] Ação imediata no app antigo: trocar segredos e senhas padrão se ainda estiver no ar; guardar a keystore fora do repositório.

**Status (17/12/2026):** código da fase pronto e testado; falta o deploy no Easypanel e o teste de fumaça real. Guia: [`04_FASE0_SETUP.md`](04_FASE0_SETUP.md).

**Critério de saída:** deploy manual funcionando; OTP de teste chegando no WhatsApp; upload virando WebP no R2; backup diário gerado.

**Decisões necessárias antes de avançar:** nenhuma bloqueante. Registrar as pendências como flags.

---

## Fase 1 — Identidade, cidadania e Carteira

**Objetivo.** O cidadão entra, recebe identidade e conta, e vê o dinheiro se movimentar corretamente.

**Entregas**
- [x] Login Google (ID token validado) e por e-mail com código; refresh token + `token_version`.
- [x] OTP: telefone **opcional**; com telefone o código vai pelo WhatsApp, sem telefone vai pelo e-mail (6 dígitos, 5 min, hash, 5 tentativas, 3 envios por hora; WhatsApp falhou → e-mail).
- [x] `ADMIN_EMAILS` → papel admin a cada login; papéis checados no banco por requisição.
- [x] Onboarding: nome, apelido, bio, interesses, **escolha de trajetória** (tela 01), avatar WebP.
- [x] Emissão da **Carteira Nacional** (`DG-000001`…), nacionalidade Democraciana, privacidade padrão (tela 02).
- [x] **Ledger:** contas (cidadã, Tesouro, BCD), `ledger_entries` só inserção, saldos em centavos, idempotência, `FOR UPDATE`.
- [x] Ato de emissão inicial do BCD → Tesouro; capital inicial **Đ500** por cidadão; **1 terreno** reservado (sem mapa ainda).
- [x] **PRBC — renda garantida:** job diário de Đ10.
- [x] Tela **Início** (saldo, renda do dia, meta semanal, comunicados — tela 03) e **Carteira** (extrato, certificados, patrimônio — tela 07).
- [x] **Perfil** com indicadores (ILC 100, ICF provisório, PMC 0, XP —) e controles de privacidade (tela 08).
- [x] PWA instalável, APK com `com.ilc.cidadao` e mesma keystore, aviso de instalação.

**Testes obrigatórios:** soma dos saldos = emissões; renda diária idempotente; OTP nunca na resposta; usuário bloqueado perde a sessão.

**Critério de saída:** cadastro completo em Android e iPhone; extrato mostrando abertura e rendas; código chegando por WhatsApp (com telefone) e por e-mail (sem telefone).

**Status (17/12/2026):** código pronto e testado (48 testes, incluindo os obrigatórios). Falta o deploy e a validação em aparelho real (Android e iPhone). Detalhes: [`05_FASE1_IDENTIDADE_CARTEIRA.md`](05_FASE1_IDENTIDADE_CARTEIRA.md).

**Já decidido (17/12/2026):** telefone opcional; sem migração do app antigo; idade mínima 18 anos.

---

## Fase 2 — Motor de recompensas

**Objetivo.** Calibrar a entrada de Đ na economia com um motor que serve para qualquer mini jogo do Mundo.

**Mudança de escopo (17/12/2026).** O Mundo é o jogo principal e os jogos viram mini jogos dentro dele, num formato ainda em discussão. Esta fase entregou só o motor; a Central de Jogos, os mini jogos e as telas de partida e resultado esperam o desenho do Mundo.

**Entregas**
- [x] Motor de partidas no servidor: semente, gabarito guardado no servidor, tempo mínimo e prazo, anti-replay (a partida fecha uma única vez).
- [x] **Renda complementar Đ10** pela 1ª atividade concluída no dia (uma vez por dia, fora do teto).
- [x] **Teto global diário** de recompensas somando todas as fontes (parâmetro) e **meta semanal flexível** (dias com atividade), sem sequência punitiva.
- [x] Painel admin de economia: Đ que saem do Tesouro por dia, por motivo e por fonte, e quanto o teto segurou.
- [x] Início mostrando renda complementar, recompensas do dia contra o teto e a meta da semana.
- [ ] **Central de Jogos** (tela 04) e telas de partida e resultado (telas 05 e 06) → dependem do desenho do Mundo.
- [x] Mini jogos inspirados no **Quiz da Constituição**, **Memória dos Emblemas** e **Despacho de Processos** → dentro do Mundo (17/12/2026, ver [`10_MINI_JOGOS.md`](10_MINI_JOGOS.md)).
- [ ] Contratos de autônomo simples (pagos por NPC/Tesouro) → o motor já aceita a fonte `contract`; o conteúdo entra com o Mundo.

**Testes obrigatórios:**
- o cliente não consegue escolher o valor da recompensa;
- o teto é respeitado entre modalidades;
- a renda complementar paga uma vez por dia.

**Critério de saída:** 2 semanas de uso de teste com a média de Đ/dia por jogador dentro da meta de balanceamento.

**Status (17/12/2026):** motor pronto e testado (59 testes no total, incluindo os três obrigatórios). Detalhes e como plugar um mini jogo: [`06_FASE2_MOTOR_RECOMPENSAS.md`](06_FASE2_MOTOR_RECOMPENSAS.md).

**Decisões a tomar:**
- valor do teto diário: Đ300, definido em 23/12/2026 (doc 40);
- tabela de recompensas por mini jogo;
- desenho do Mundo e dos mini jogos.

---

## Fase 3 — Feed e comunidade

**Objetivo.** Dar vida social à nação e substituir o Diário Oficial atual.

**Entregas**
- [x] Feed com paginação por cursor, posts com imagem (WebP/R2), curtidas, comentários (2026-12-20, doc 28).
- [x] Stories de 24 h (2026-12-20, doc 28).
- [x] Publicações oficiais por ministério e comunicados (selo Oficial, doc 28).
- [x] Editor de foto, story em tela cheia com elementos e enquete, legenda editável e mural do perfil (2026-12-24, doc 28, seção 9).
- [x] Denúncia e fila de moderação (`/moderacao`, abre caso no SARC); filtro automático por lista de termos (`feed.blocked_words`) entregue (doc 28).
- [ ] Notificações: avisos de curtida e comentário entregues (sino do Início); faltam tempo real (SSE) e push nativo.
- [ ] **Regra:** curtidas e popularidade **não** alteram ILC nem PMC. Postar pode contar como atividade só se a regra for aprovada.

**Critério de saída:** postar, comentar, denunciar e moderar de ponta a ponta; feed fluido em celular fraco.

**Decisão do dono (2026-12-20):** o Início vira o Feed, um "Instagram do governo". Os **cidadãos podem postar**, além de ministérios e instituições. O "Para você hoje" continua no topo, compacto; saldo e meta da semana migram para a aba Cidadão.

**Decisões tomadas (2026-12-20):** denúncia procedente pode abrir caso no SARC; fila de moderação própria; postar **não** conta como atividade; limite diário em `settings`; stories ficam para a 2ª fatia.

---

## Fase 4 — Governo, ILC 2.0 e carreiras

- [x] 2026-12-20: navegação nova (Início, Mundo, Conflito, Governo, Cidadão, Mais) e "Para você hoje" com contadores (doc 27).

**Objetivo.** Instituições funcionando com garantias: justiça cívica, mérito, carreiras e participação popular.

### 4a. Administração

- [~] Menu inferior: **Pontuação** (todos), **Homologação** e **Configuração** (admins). *(19/12/2026: entram pelo Perfil, sem mexer no menu de 5 itens; doc 25)*
- [~] Homologação como fila única: eventos de pontuação, admissões, promoções, certificados, conteúdo, grandes despesas. *(19/12/2026, [doc 25](25_HOMOLOGACAO.md): despesas, indicações de mérito e aviso dos recursos; promoções seguem automáticas)*
- [~] Configuração: catálogo de tipos de infração (feito, doc 24) e de eventos, parâmetros econômicos, regras de carreira, flags.
- [x] `audit_log` em toda ação administrativa.

### 4b. ILC 2.0

- [x] **SARC:** tipos I–V, casos, três advertências por infração equivalente, validade, notificação (tela 17). *(19/12/2026, [doc 24](24_JUSTICA_CIVICA.md))*
- [x] **SIFT:** casos fiscais, ICF, classes A–E, regularização. *(19/12/2026, [doc 26](26_SIFT_E_SRMC.md))*
- [x] **SRR:** recurso com prazos (15/30/30 dias, novas provas), efeito suspensivo, julgador diferente do autor, resultados (tela 18); **PNR** (job de reabilitação). *(19/12/2026, doc 24)*
- [x] **SRMC:** indicação → homologação → PMC → certificado; graus I–VI. *(19/12/2026, doc 26; a Ordem Nacional fica pendente)* (tela 19).
- [x] Garantias implementadas: sem sanção sem defesa; sem decisão punitiva só automática; recorrer não penaliza. *(valem para SARC, SIFT, SRR e SRMC)*

### 4c. Carreiras e Academia

- [x] Carreiras, patentes e níveis, **vagas** (Modelo C), licença e retorno à vida civil. *(19/12/2026: 5 carreiras civis, doc 21; a militar vem com a Fase 7.)*
- [~] **Academia Nacional:** provas de admissão (10 questões, 60%), novas tentativas, cursos preparatórios (tela 09). Detalhe novo no [doc 12](12_QUIZZES_E_ACADEMIA.md): Biblioteca com XP por conteúdo inédito, tetos diários de XP por fonte e exame de promoção com 80%.
- [x] **Sistema Nacional de Quizzes** ([doc 12](12_QUIZZES_E_ACADEMIA.md)). **Completo em 22/12/2026**, com a [Copa](31_COPA_DE_INTELIGENCIA.md) e os [projetos nacionais](32_PROJETOS_NACIONAIS.md). Quiz Diário (conhecimentos gerais, Đ10 por acerto, teto Đ50), Quiz Constitucional (aceleração universal), Quiz Profissional (aceleração da área + XP), Exame de Promoção e Copa Nacional de Inteligência.
- [ ] Missões profissionais com XP; **promoção** por XP + missões + nota + tempo + vaga (tela 10).
- [ ] Folha semanal: base 60% + variável 40% pelas metas (parametrizável), paga pelo Tesouro; IR na fonte.

### 4d. SNPP ([doc 23](23_SNPP_PARTICIPACAO_POPULAR.md))

- [x] Ciclos de votação com projetos civis analisados (análise técnica, jurídica e orçamentária obrigatória). **Entregue em 19/12/2026.**
- [x] **Etapa 1:** aprovar/rejeitar. **Etapa 2:** prioridade (Borda). Tela Governo → Votação.
- [x] Voto secreto (participação separada da cédula); sem recompensa ou peso por riqueza ou PMC.
- [x] Resultados publicados; a fila de execução segue a prioridade (inicia as pesquisas do Ministério de C&T).

**Critério de saída:**
- admissão e promoção rodando de ponta a ponta;
- advertência → recurso → decisão → reabilitação testados;
- um ciclo de votação completo.

**Decisões a tomar:**
- estrutura detalhada das carreiras e salários;
- composição das comissões;
- regra de conversão da escala antiga, se houver.

---

## Fase 5 — Mundo e economia produtiva

**Objetivo.** O tycoon: terra, trabalho, empresas e mercado, com economia estável.

**Entregas**
- [x] **Mundo piloto em 3D isométrico (2.5D)** com three.js, estilo cartoon flat, modelos feitos em código (arte original): bairro de 40×40 lotes, prédios característicos por instituição, ruas que se conectam sozinhas, giro de 90° e zoom.
- [x] **Editor do mundo para admins:** colocar, mover, girar, renomear e remover elementos; pincel para ruas, árvores e lotes; bairro inicial carregável; tudo na auditoria. Detalhes: [`07_MUNDO_PILOTO.md`](07_MUNDO_PILOTO.md).
- [x] **Fotos e contagem no Construir, horas na patente e aviso de promoção** (27/12/2026, [doc 49](49_PLANO_BAIRRO_E_SERVICOS_MILITARES.md)).
- [x] **Quatro serviços militares animados por patente**, com ajuda na cena e desafios variados (27/12/2026, doc 49, etapas 3 e 4).
- [x] **Revisão da experiência do jogador** (27/12/2026, [doc 50](50_REVISAO_DE_UX.md)).
- [x] **Manutenção do jogo durante o deploy** (27/12/2026, [doc 51](51_MANUTENCAO.md)).
- [ ] **Bairro que cresce com os jogadores** ([doc 52](52_PLANO_BAIRRO_QUE_CRESCE.md)): obras em conjunto, atributos, mapa de 50×50 com troca segura, educação, polícia, bombeiros, esgoto, quartel, ampliação das empresas, porto, trem, aeroporto e pesquisas no mapa. Plano aprovado em 27/12/2026; etapas 1 (mapa novo), 2 (bairro vivo), 3 (polícia e bombeiros, que viraram Chamados abertos a todos no doc 57), 4 (pesquisas no mapa e aviões) 5 (empresa que cresce) 6 (porto e trem), 7 (quartel, aeroporto e níveis) e 8 (móveis, máquinas e pão especial) na `main`; situação no [doc 53](53_ETAPAS_DO_BAIRRO.md).
- [x] **Feira Nacional com mapa de 40 fases** (27/12/2026, [doc 55](55_FEIRA_NACIONAL.md)). Na `main`; falta o deploy.
- [x] **Balões da Praça com mapa de 40 fases, escolha na fila e balões especiais** (28/12/2026, [doc 56](56_BALOES_DA_PRACA.md)). Na `main`; falta o deploy.
- [x] **Constituição para ler em Governo e hino** (27/12/2026, [doc 54](54_CONSTITUICAO_E_HINO.md)). Falta o texto oficial.
- [x] **Lotes do mapa ligados aos terrenos (CNP).** O cidadão escolhe o lote ou deixa o sistema escolher. Lote com dono fica protegido contra remoção. Ao visitar, os outros veem só dados públicos, e o nome do dono aparece só se ele permitir. Detalhes no doc 07.
- [ ] **CNP:** titularidade única, construção por níveis (casa simples Đ500…), melhorias que consomem recursos.
  - [x] **Construção por níveis com duração real** (18/12/2026): Casa simples, média e grande, com custo para o Tesouro, obra em tempo real, aceleradores, andaime e casa no mapa ([doc 13](13_OBRAS_E_ACELERADORES.md)). Valores ilustrativos, editáveis pelo admin (decisão de 18/12/2026).
- [x] **Tela de Configuração (admin)** (18/12/2026): todos os parâmetros de `settings`, com unidade (Đ, %, duração), validação no cliente e no servidor, motivo obrigatório e auditoria.
  - [x] **Melhorias que consomem recursos (19/12/2026)** ([doc 14, seção 11](14_EMPRESAS_E_MERCADO.md)): níveis 2 e 3 do terreno pedem tábua e aço do estoque das empresas.
- [ ] **CNE:** abrir empresa (níveis I–V), setores iniciais, **produção híbrida** (automática + turno ativo + funcionários), demonstrativo diário, ILE 10% (tela 13).
  - [x] **1ª entrega (18/12/2026)** ([doc 14](14_EMPRESAS_E_MERCADO.md)): lote novo comprado do Estado, cadeia agrícola (fazenda → moinho → padaria), níveis I–V com multiplicador, ciclo de produção em tempo real com bônus de atividade e aceleradores de produção, estoque append-only, conta própria da empresa (aportar e retirar), modelos 3D no mapa. Decisões do dono de 18/12/2026; valores ilustrativos.
  - [x] **Funcionários NPC e folha (19/12/2026)** ([doc 14, seção 5](14_EMPRESAS_E_MERCADO.md)): vagas por nível, bônus de produção, salário do caixa pago no fechamento diário, suspensão sem caixa. Demonstrativo e ILE já entregues (doc 15).
  - [x] **Falência e recuperação (19/12/2026)** ([doc 14, seção 6](14_EMPRESAS_E_MERCADO.md)): insolvência, recuperação com prazo, encerramento com liquidação e lote devolvido ao Estado.
  - [x] **2ª leva de setores (19/12/2026)** ([doc 14, seção 10](14_EMPRESAS_E_MERCADO.md)): madeireira, serraria, mineradora e siderúrgica. Faltam construção civil, tecnológico e comercial além da padaria.
- [ ] **Empregos:** Central Nacional de Empregos, salários do caixa da empresa; contratos de autônomos.
  - [x] Salários do caixa da empresa para funcionário NPC (19/12/2026). Falta cidadão empregado, Central de Empregos e contratos de autônomos.
- [x] **Mercado (SMG)** (19/12/2026, [doc 14, seção 7](14_EMPRESAS_E_MERCADO.md); falta a tela 12 completa): produtos com categoria (estratégico, essencial, comum), ordens de compra e venda, IC 5%, preço de referência pelas transações (tela 12).
- [ ] Empresas NPC de abastecimento, com redução automática conforme cresce a produção dos jogadores.
  - [x] **Mercado Nacional (18/12/2026):** a população virtual compra a preço de referência até a demanda do dia e vende insumo com margem; o Tesouro paga e recebe; negociações append-only ([doc 14](14_EMPRESAS_E_MERCADO.md)).
  - [x] Redução automática conforme cresce a produção dos jogadores (19/12/2026, [doc 14, seção 8](14_EMPRESAS_E_MERCADO.md)).
- [ ] **Tributos:** IR progressivo mensal, IPI 0,5% ao mês, isenções.
  - [x] **IC e ILE das empresas (18/12/2026)** ([doc 15](15_TRIBUTOS.md)): IC 5% retido em toda venda, inclusive ao Mercado Nacional; ILE 10% sobre o lucro no fechamento diário, com demonstrativo append-only e reserva do imposto no caixa; entradas do Tesouro no painel de economia. Decisões do dono de 18/12/2026; alíquotas ilustrativas.
  - [x] **Simulador de economia (19/12/2026)** ([doc 19](19_SIMULADOR_ECONOMIA.md)): `pnpm sim`, 30 dias com 200 bots sem violar invariantes; valores aguardam o dono.
  - [x] **Estabilidade econômica e eventos (19/12/2026)** ([doc 18](18_ESTABILIDADE_ECONOMICA.md)): inflação por cesta, faixas, alertas e eventos que mexem no preço.
  - [x] **Orçamento público (19/12/2026)** ([doc 17](17_ORCAMENTO_PUBLICO.md)): ministérios, dotação, despesas e Portal da Transparência; licitações na Fase 6.
  - [x] **IPI e isenções (19/12/2026)** ([doc 15, seção 4](15_TRIBUTOS.md)): 0,5% ao mês, primeira residência isenta, sem confisco.
  - [ ] IR (chega com salários e funcionários).
- [x] **População virtual (19/12/2026)** ([doc 14, seção 9](14_EMPRESAS_E_MERCADO.md)): crescimento composto (4 dias = 1 ano), mão de obra e painel do admin.
- [ ] **Orçamento (SNOP):** contas por ministério, despesas ordinárias e grandes (Homologação), licitações simples, Portal da Transparência.
- [ ] **Estabilidade (SNEE):** cesta de preços, inflação, painel do BCD, alertas por faixa e medidas pré-autorizadas.
- [x] **Mini jogos dentro do Mundo**, usando o motor da Fase 2, abertos pelos prédios: Despacho de Processos no Ministério, Quiz da Constituição na Escola Nacional, Memória dos Emblemas no Museu Nacional. Entregue em 17/12/2026: banco inicial + admin, tabela atual de recompensas, partidas de cerca de 1 min ([`10_MINI_JOGOS.md`](10_MINI_JOGOS.md)).
  - [x] Acertou ou errou na hora em todos os quizzes, provas, exames, Copa, Análise de Dados, Despacho e desafios do Conflito (28/12/2026, [doc 10](10_MINI_JOGOS.md)).
- [x] **Login com Google no APK** (19/12/2026, [doc 11, seção 9](11_DEPLOY_EASYPANEL.md)): plugin nativo no código e APK 2.1.0 a gerar. **Falta o dono** criar o cliente OAuth Android (pacote + SHA-1) e disparar o workflow; testar no aparelho.
- [ ] **Tarefas com duração real e aceleradores** (decisão de 17/12/2026, vinda do guia militar):
  - construir e melhorar no terreno (CNP) e na empresa (CNE) leva tempo real;
  - mini jogos e missões pagam **aceleradores** (construção, produção, pesquisa e universal) além de Đ;
  - os aceleradores ficam num inventário de itens separado do ledger, append-only e auditado;
  - não são vendidos por dinheiro real e não aceleram combate.

  É recompensa sem emitir Đ, o que ajuda a controlar o teto diário e a inflação.

  - [x] **Base entregue em 18/12/2026** ([doc 13](13_OBRAS_E_ACELERADORES.md)): inventário append-only `accelerator_entries`; parcela = 1/15 da duração; teto de 5 parcelas (1/3) por projeto; tipos universal, construção, produção, pesquisa e produção militar; o Quiz Constitucional paga universais; job do worker conclui as obras vencidas.
  - [ ] Aceleradores de área (Quiz Profissional, missões) e uso na empresa, na pesquisa e na produção militar.
- [ ] **População virtual** da DG (100 mil habitantes; 4 dias reais = 1 ano simulado), com mão de obra para as empresas e, mais tarde, para a reserva militar.
  - [x] Tamanho (`pop.size`) e consumo diário por mil habitantes, que definem a demanda do Mercado Nacional (18/12/2026).
  - [ ] Crescimento (4 dias reais = 1 ano) e mão de obra.
- [ ] Simulador de economia offline (script) para rodar 30 a 90 dias com bots e medir a inflação.

**Critério de saída:**
- simulação de 30 dias com inflação na faixa *estável/atenção*;
- nenhum caminho cria Đ fora do BCD;
- falência e recuperação funcionando.

**Decisões a tomar:** alíquotas finais, preços e custos, emissão inicial e orçamento sustentável.

---

## Fase 6 — Pesquisa e desenvolvimento

**Objetivo.** Progresso coletivo que melhora a vida de todos.

**Entregas**
- [ ] Árvore nacional (9 áreas) com pré-requisitos e efeitos (`technology_effects` na economia e infraestrutura).
- [ ] Fila nacional com vagas por capacidade (universidades e laboratórios).
- [ ] PP passivos (job) e ativos (atividades de cientistas); PP **no projeto**, Đ e XP para o cientista (tela 15).
- [ ] Projetos civis podem vir do SNPP; pesquisas militares e estratégicas ficam reservadas.
- [ ] Indicação automática ao SRMC para contribuição extraordinária, com homologação humana.

**Critério de saída:** primeira tecnologia (ex.: Medicina avançada) desbloqueada e aplicando o efeito.

**Decisões a tomar:** parâmetros da árvore (metas de PP, custos, prazos).

---

## Fase 7 — Defesa e diplomacia (módulo opcional)

**Objetivo.** Estratégia cooperativa num mundo persistente, sem obrigar ninguém a combater. Guia de design: [`08_DEFESA_SISTEMA_MILITAR.md`](08_DEFESA_SISTEMA_MILITAR.md).

**1ª fatia entregue em 22/12/2026:** [doc 33](33_CONFLITO.md), com árvore de habilidades e medalhas. Fidelização no [doc 34](34_PLANO_FIDELIZACAO.md): etapas 0 a 6 prontas. `[~]` = parcial.

**Entregas**
- [x] **Tarefas persistentes** com duração real. Um job conclui as vencidas. A mesma base serve para construção, produção, pesquisa, formação e movimento.
- [x] **Protótipo de combate híbrido (Modelo C):**
  - ordens persistentes;
  - resolução automática em ciclos programados (job);
  - relatório por batalha com integridade, abastecimento e próximo ciclo;
  - testes de justiça com jogadores offline.

  É a primeira etapa recomendada pelo guia.
- [~] **Divisões** terrestres (infantaria, motorizada, mecanizada, blindada):
  - dois espaços de apoio;
  - atributos e veterania (recruta → elite);
  - modernização pelo SNPD.
- [~] **Recrutamento → treinamento → equipagem → mobilização.** Os centros de treinamento limitam as formações simultâneas. Não há teto fixo de divisões.
- [x] 2026-12-23: miniaturas das tropas a partir do modelo do dono, com 3 patentes e 3 poses (doc 30, seção 0).
- [~] **Mapa estratégico de províncias em 3D, separado do Mundo** (decisão de 17/12/2026): mapa-múndi no estilo de grande estratégia, com as peças do conflito em 3D e arte original (ver doc 08). Aberto a partir do Ministério da Defesa. Mostra a DG e as nações vizinhas (nomes provisórios na tela 16):
  - terreno e clima como modificadores;
  - controle de território que muda com as batalhas.
- [ ] **Logística.** Combustível, munição, suprimentos e manutenção vêm da produção das empresas (Fase 5). Faltar recurso gera penalidades progressivas.
- [ ] **Estruturas militares como prédios do Mundo:**
  - fortificações;
  - bases;
  - depósitos;
  - centros de treinamento;
  - bases aéreas e portos (mais tarde).
- [ ] **Comando por patente e função**, com promoção por provas, experiência e desempenho (carreiras da Fase 4).
- [ ] **Carreira do militar no mapa** (proposta do dono, 18/12/2026; doc 08): visão do mapa e serviços pela patente, serviços suaves e de risco (sorteio + mini jogo), internação ao falhar, comando de grupos a partir de sargento e árvore de habilidades.
- [ ] **Nações bot com as mesmas regras dos jogadores:**
  - perfis (expansionista, comercial, pacifista, militarista, tecnocrática, isolacionista);
  - diplomacia (comércio, alianças, não agressão, sanções, cooperação, paz);
  - guerras entre bots com efeito na economia.
- [ ] Contratos da Defesa com empresas, dentro do orçamento.

**Depende de outras fases:**
- A **população virtual** e os **aceleradores** chegam antes, na Fase 5.
- O protótipo de combate segue a ordem do roadmap (decisão de 17/12/2026): vem depois da economia e da pesquisa, porque o exército depende de produção, população e tecnologia.

**Critério de saída:**
- uma batalha entre duas províncias resolvida em ciclos, com o jogador offline;
- relatório correto;
- consumo de suprimentos e reposição de efetivo funcionando.

**Decisões a tomar:**
- fórmula dos ciclos;
- valores de atributos, custos e tempos;
- ocupação, paz e exaustão;
- força aérea e naval;
- névoa do mapa e comportamento dos bots;
- proteção de jogadores offline e de nações novas.

---

## Fase 8 — Vida própria e economia avançada

**Objetivo.** Nação ativa mesmo com poucos jogadores; camadas avançadas de economia.

**Entregas**
- [ ] **Bots/NPCs** (OpenRouter): jornalistas, empresários, governantes estrangeiros, professores, população simulada, adversários. Selo de assistente, fila com limite, modelos reserva, fallback roteirizado e as mesmas regras de conteúdo e economia.
- [ ] Eventos recorrentes e sazonais: econômicos (superprodução, crise energética…), desportivos (Superliga, Copa), cerimônia do **Dia Nacional do Mérito Cívico**.
- [ ] Serviços financeiros: poupança, títulos do Tesouro, empréstimos e financiamento (com fonte identificável).
- [ ] **Bolsa de Valores Democrata (BVD)**, ações de empresas, dividendos, índice INE.
- [ ] Comércio exterior e tarifas por tratados.
- [ ] Rankings independentes e opcionais (patrimônio, mérito, empresas, militar, pesquisa, desporto).
- [ ] Futuro: adaptação digital da **Conquista Global**.

**Critério de saída:** plataforma ativa sem intervenção diária por 30 dias, com economia estável.

---

## Jogo dos espiões (Infiltrados)

- [x] Plano no [doc 39](39_PLANO_JOGO_ESPIOES.md) e serviço separado aprovado pelo dono (23/12/2026)
- [x] Etapa 1: serviço de salas, chave, sala de espera e volta depois da queda
- [x] Teste sem conta por link, painel de teste e relatos de erro e melhoria (doc 39, seção 0.1)
- [x] Etapa 2: tela na horizontal, mapa do Arquivo, bonequinhos, andar e visão
- [ ] Medir a ronda num celular simples, em rede móvel (doc 39, seção 0.2)
- [x] Etapa 3: papéis, 8 tarefas sorteadas, prisão, assembleia, voto, fim e prêmio (doc 39, seção 0.3)
- [ ] Dono: definir os tetos de Đ por dia e por semana (`spy.reward_daily_cap` e `spy.reward_weekly_cap`)
- [x] Etapa 4: sabotagens, dossiê, texto livre e regras da sala (doc 39, seção 0.4)
- [x] Mais personalização do soldado: 44 itens em seis partes, também no Conflito (doc 39, seção 0.9; 23/12/2026)
- [x] Etapa 5: aparência, medalhas, plano do dia, denúncia, moderação e painel (doc 39, seção 0.5)
- [x] Etapa 6: prédio no Mundo, salas abertas, convocação no grupo, sons e atalho para todos (doc 39, seção 0.6)
- [x] Tarefas com visual de cada sala, som e mais desafio (doc 39, seção 0.7)
- [x] Toque com dois polegares e telas de todos os tamanhos (doc 39, seção 0.8)
- [ ] Admin: colocar o Arquivo Nacional no mapa em produção
- [ ] Gerar um APK novo para o Android girar a tela sozinho

---

## Trilhas contínuas (todas as fases)

| Trilha | O que fazer sempre |
|---|---|
| Segurança | Revisão de cada endpoint novo (papel, idempotência, rate limit); dependências atualizadas |
| Privacidade | Campos novos privados por padrão; voto secreto; dados mínimos |
| Economia | Painel de emissão × arrecadação; testes de soma do ledger; parâmetros só em `settings` |
| Qualidade | Testes de regras puras + integração + e2e dos fluxos principais; build de APK a cada versão |
| Operação | Backup diário e teste de restauração mensal; monitoramento de jobs e da cota do OpenRouter |
| Produto | Testes com jogadores ao fim de cada fase; ajustar valores ilustrativos antes de fixar |
| Documentação | Atualizar `01`, `02` e `03` a cada decisão; registrar regras substituídas |

---

**Layout refinado:** `[x]` aprovado pelo dono e aplicado no app todo em 23/12/2026 ([doc 35](35_LAYOUT_REFINADO.md)).

**Avisos no celular:** `[~]` código pronto em 23/12/2026 ([doc 36](36_AVISOS_NO_CELULAR.md)); falta o dono cadastrar as chaves.

**Eventos da Democracia:** `[x]` 23/12/2026 ([doc 37](37_EVENTOS_DA_DEMOCRACIA.md)).

## Alpha 1.0 ([doc 40](40_ALPHA_1_0.md))

- [x] Valores e regras das etapas 1 a 5. *(24/12/2026)*
- [x] Questionário dos jogadores e painel da administração. *(24/12/2026)*
- [x] Pesquisa por aba no lugar do questionário (29/12/2026, [doc 60](60_PESQUISA_POR_ABA.md)).
- [x] Menu da cidade, folha Mais em grupos e trabalho à vista (31/12/2026, [doc 62](62_MECANICAS_A_VISTA.md)).
- [ ] Aba Governo que anda sozinha: plano em cinco etapas, à espera do dono (30/12/2026, [doc 61](61_PLANO_ABA_GOVERNO.md)).
- [ ] Plano único com bairro, Conflito refinado, Alto Comando e ministérios: PDF à espera do dono (02/01/2027, [doc 67](67_PLANO_UNICO.md)).
- [x] Simulações de 16, 30, 54, 120 e 365 dias. *(24/12/2026)*
- [ ] Sete dias de teste com 6 a 10 pessoas e checklist de 12 itens.
- [ ] Exames com dificuldade por patente, 12 ramos de pesquisa e contratos.
- [x] Funcionários que valham a pena: folha menor, produção maior, níveis e habilidades (25/12/2026, [doc 46](46_PLANO_FUNCIONARIOS_E_PRECOS.md)).
- [x] Melhorias das empresas, fase 1: metas e "Vale a pena?" (27/12/2026, [doc 47](47_PLANO_MELHORIAS_EMPRESAS.md)).
- [ ] Melhorias das empresas, fases 2 a 6: à espera do dono (doc 47, seção 9).
- [x] Prazo nos anúncios do Mercado, com devolução automática e aviso no celular (27/12/2026, [doc 14](14_EMPRESAS_E_MERCADO.md), seção 15).
- [x] Negociar com cidadãos: tela nova e compra sem caixa que não trava mais o mercado (27/12/2026, [doc 14](14_EMPRESAS_E_MERCADO.md), seção 14).
- [x] Falência cancela as ordens abertas da empresa (27/12/2026, [doc 14](14_EMPRESAS_E_MERCADO.md), seção 6).

## Novos mini jogos ([doc 41](41_PLANO_NOVOS_MINI_JOGOS.md))

- [x] Primeiro jogo de cada carreira, liberado ao entrar (24/12/2026, [doc 43](43_JOGOS_DE_CARREIRA.md)).
- [x] Segundo jogo de cada carreira (24/12/2026, doc 43).
- [x] Regras, níveis e conferência no servidor dos seis jogos abertos a todos (24/12/2026, [doc 42](42_ESTRUTURA_NOVOS_MINI_JOGOS.md)).
- [x] Telas dos seis jogos, ligadas a pedido do dono (24/12/2026), com o interruptor `arcade.open`.
- [x] Sons de ambiente, telas, momentos e toques (24/12/2026, [doc 44](44_SONS.md)).
- [x] Review de microinterações e fim de partida com sensação de conquista (24/12/2026, [doc 45](45_MICROINTERACOES.md)).
- [x] Preços, demanda e oferta novos, e equipe completa com +60% de produção por 20% do lucro (25/12/2026, [doc 46](46_PLANO_FUNCIONARIOS_E_PRECOS.md), etapa 1).
- [x] Níveis e habilidades dos funcionários: Automático, Produção e Rapidez (25/12/2026, doc 46, etapa 2).
- [x] Venda explicada: recibo, lista "Suas vendas" e marcos (25/12/2026, [doc 14, seção 12](14_EMPRESAS_E_MERCADO.md)); falta o dono validar ([doc 46, seção 9](46_PLANO_FUNCIONARIOS_E_PRECOS.md)).
- [x] Cinco níveis e melhorias em 31 jogos, avaliadas pelo dono num protótipo (31/12/2026, [doc 63](63_NIVEIS_DOS_MINI_JOGOS.md)). Na `main` em 31/12/2026.
- [ ] Imagens novas dos emblemas da Memória: próxima etapa.

## Cidade com um bloco por cidadão ([doc 58](58_PLANO_CIDADE_POR_BLOCOS.md))

- [x] Perguntas respondidas e plano visual entregue (29/12/2026)
- [x] Versão 2, com os comentários e as dez respostas do dono (29/12/2026)
- [x] Versão 3, com ilhas, pontes estaiadas e carregamento do mapa (29/12/2026)
- [x] Versão 4, sem ilhas e com três tamanhos de bloco (01/01/2027)
- [ ] As onze respostas que faltam (doc 58, seção 2)
- [ ] Etapas 1 a 7

## Novo conceito: cidades que vivem ([doc 65](65_NOVO_CONCEITO_CIDADES.md))

- [x] Plano visual entregue (01/01/2027)
- [ ] Respostas do dono (doc 65, seção 2)
- [ ] Protótipo de uma cidade, fora do jogo
- [ ] Plano separado da Administração Pública

## Conflito mais interativo ([doc 59](59_PLANO_CONFLITO_INTERATIVO.md))

- [x] Quatro perguntas respondidas e plano visual entregue (29/12/2026)
- [x] Versão 2, com os cinco comentários do dono (29/12/2026)
- [x] Versão 3, com 20 ideias para o dono escolher (31/12/2026)
- [x] Versão 4, com Marinha, Aeronáutica e 28 ideias destrinchadas (01/01/2027)
- [x] Plano do Conflito no novo conceito de jogo (01/01/2027, [doc 66](66_CONFLITO_NO_NOVO_CONCEITO.md))
- [ ] Os 15 pontos a confirmar (doc 59, seção 2) e os 8 do doc 66
- [ ] Etapas 1 a 8

## Decisões pendentes, por fase em que bloqueiam

| Decisão | Bloqueia a fase |
|---|---|
| Política de moderação do feed | 3 |
| Estrutura das carreiras, salários e comissões | 4 |
| Alíquotas, preços, custos, emissão inicial e orçamento (IC 5% e ILE 10% em uso como ilustrativos, doc 15) | 5 |
| Parâmetros da árvore tecnológica | 6 |
| Regras de batalha, mapa e países (pontos abertos do guia militar, doc 08) | 7 |
| Carreira do militar: patentes, chance de risco, internação, grupos e árvore (doc 08) | 7 |
| Tetos diários de XP por fonte, intervalo entre exames, regras da Copa (doc 12) | 4 |
| Valores das empresas e do Mercado Nacional (preços, demanda, níveis, receitas; ilustrativos, doc 14) | 5 |
| Validação constitucional integral (104 artigos) | Antes do lançamento público |
| Nome e identidade visual finais | Antes do lançamento público |
