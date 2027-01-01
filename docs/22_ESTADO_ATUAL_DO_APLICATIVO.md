# 22 — Estado atual do aplicativo Nação Digital (ILC)

Retrato geral em **19/12/2026**: o que o aplicativo faz hoje, em detalhe, e o que falta, em resumo. Para o histórico e as decisões, veja o registro (`09`); para cada área, o doc indicado.

## 1. Visão geral

A Nação Digital é uma simulação nacional da **Democracia Gerenciada (DG)** em que o cidadão vive num mundo 3D, trabalha, produz, negocia, pesquisa e faz carreira. O universo é fictício e os **Democratas (Đ) são moeda só virtual**. O **Mundo 3D é o jogo principal**; os jogos antigos são mini jogos dentro dos prédios.

- **Plataformas:** site/PWA (React 19 + Vite) e app Android (Capacitor, APK 2.1.0 com login nativo do Google preparado). Deploy manual no Easypanel (API, worker, site, Postgres, R2, Resend, WAHA, Google OAuth). Doc 11.
- **Código:** monorepo pnpm com `apps/api` (Fastify), `apps/worker` (pg-boss), `apps/web`, `packages/core` (domínio), `packages/db` (Drizzle, 25 migrations, 0000 a 0024), `packages/shared` (regras puras e catálogos) e `scripts/sim` (simulador).
- **Números:** cerca de 47 tabelas, 94 rotas de API, 90 parâmetros editáveis, 29 tipos de elemento no Mundo, 147 testes automatizados (shared 38, db 4, core 73, worker 2, api 26, web 4).

## 2. Princípios que o código garante

1. **Ledger de partidas dobradas, só inserção:** `transfer()` idempotente, nunca saldo negativo, nenhum Đ nasce fora do BCD. `ledger_entries`, `audit_log`, `reward_grants`, PP, XP, tentativas de exame e missões são protegidos por trigger contra alteração e exclusão.
2. **O servidor manda:** o cliente nunca envia valor de recompensa; atividades usam sessão com seed e gabarito no servidor, tempo mínimo, prazo e finalização única.
3. **Nada de número de economia fixo no código:** tudo em `settings` (status aprovado, ilustrativo ou pendente), editável em Perfil → Configuração, com validação e auditoria.
4. **Teto diário de recompensas** com trava por usuário; fontes com teto próprio (Quiz Diário, pesquisa).
5. **Toda edição de admin vai para a auditoria**, com antes e depois.
6. **Privacidade:** campos novos nascem privados; OTP e tokens nunca vão para log.
7. **Cidadania livre, carreira opcional:** sem penalidade por inatividade; mérito (PMC, XP, ILC, ICF) separado da moeda.

## 3. O que o aplicativo contempla

### 3.1 Identidade, cidadania e Carteira (Fases 0 e 1; docs 04, 05)
- Login por **Google** ou **OTP** (WhatsApp via WAHA quando há telefone; e-mail via Resend quando não há), JWT com refresh em cookie, idade mínima de 18 anos.
- Onboarding com Carteira Nacional (número, foto, perfil, interesses, trajetória), **capital inicial de Đ500** e um terreno inicial, **renda cidadã diária** e renda complementar (PRBC).
- Carteira: saldo, extrato, abas de receitas e despesas, comprovantes (IPI, tributos).
- Perfil com privacidade por campo e instalação do app (banner de PWA/APK).

### 3.2 Motor de recompensas e Configuração (Fase 2; doc 06)
- Recompensas por mini jogos, quizzes, missões e contratos, com teto diário global, tetos próprios e partidas de treino além do limite.
- Painel de economia (admin): emissão por dia e por fonte, quanto o teto segurou.
- Tela de Configuração: todos os valores do jogo, com unidades (Đ, %, bps, segundos), validação estruturada e auditoria.

### 3.3 Mundo 3D (doc 07)
- Bairro piloto 40×40 lotes em isométrico (three.js), estilo cartoon flat, **30 tipos de elemento com modelos feitos em código**: instituições (Palácio, Congresso, Ministério, Escola, Museu, Banco Central, Tribunal, Academia, Diário Oficial, **Universidade e Laboratório**, Arquivo Nacional), casas, comércio, fábrica, praças, lagos, árvores, ruas que se conectam sozinhas.
- Giro de 90°, zoom por botões, pinça e roda; padrão **popup → tela completa**.
- **Editor para admins:** colocar, mover, girar, renomear e remover, pincéis, bairro inicial carregável, tudo auditado (trava 727002). O catálogo mostra a foto de cada elemento e quantos já existem no bairro.
- **Terrenos dos cidadãos** no mapa, com o nome opcional e a casa conforme o nível.

### 3.4 Mini jogos e quizzes (docs 10, 12, 42)
- Em quizzes, provas, exames, Copa, Análise de Dados, Despacho e desafios do Conflito, cada resposta mostra na hora se acertou, com a explicação.
- **Quiz Diário** (Escola; conhecimentos gerais; Đ10 por acerto; teto próprio de Đ50), **Quiz Constitucional** (Escola; paga aceleradores universais), **Despacho de Processos** (Ministério) e **Memória dos Emblemas** (Museu).
- **Seis novos mini jogos em 3D** (doc 42), com nota conferida no servidor e cinco níveis (doc 63); a Feira Nacional (doc 55) e os Balões da Praça (doc 56) têm mapa de 40 fases, estrelas e ajudas ganhas jogando: Posto de Fronteira (Ministério), Mestre de Obras (Residencial), Feira Nacional (Mercado), Balões da Praça (Praça), Entrega do Diário (Diário) e Rota da Carga (Fábrica). Depois vieram os jogos dos serviços da cidade (doc 57): polícia, bombeiros, coleta, saúde, ônibus e táxi.
- **Dois jogos para cada carreira** (doc 43), liberados ao entrar: Dados da Nação e Mistura Certa (cientista), Rede da Cidade e Ponte Firme (engenheiro), Carga Encaixada e Linha de Montagem (industrial), Preço Justo e Mesa do Banco (economista), Contradição e Acordo na Mesa (jurista), Campo Seguro e Vigia do Radar (militar). Rendem XP e cumprem a missão do dia, sem pagar Đ por partida.
- **Sons em todo o app** (doc 44): ambiente no Mundo, no Conflito e nos jogos, sons de momentos e de toque, com chaves e volume em Perfil.
- **Microinterações e conquista** (doc 45): toda peça responde ao toque, falha de rede oferece tentar de novo e o fim de partida mostra estrelas, prêmio, recorde pessoal e o próximo passo.
- Banco de conteúdo editável pelo admin; um prédio pode abrir vários jogos.

### 3.5 Aceleradores e obras (doc 13)
- Inventário **append-only** de aceleradores proporcionais (universal, construção, produção, pesquisa; produção militar reservada). Cada parcela tira 1/15 da duração, com teto de 5 por projeto.
- **Obras no terreno com duração real**, níveis 1 a 3, andaime e casa no mapa, aceleradas por parcelas; os níveis 2 e 3 **consomem tábua e aço** do estoque das empresas do dono.

### 3.6 Empresas, produção e Mercado (doc 14)
- Abrir uma **empresa (CNE)** num lote comprado do Estado; **7 setores**: fazenda, moinho, padaria, madeireira, serraria, mineradora e siderúrgica, com receitas e cadeia (trigo → farinha → pão; madeira → tábua; minério → aço).
- **Ciclos de produção em tempo real**, aceleráveis; níveis da empresa; caixa próprio (aportar e retirar).
- **Mercado Nacional** da população virtual, com demanda por mil habitantes, oferta que recua conforme os jogadores produzem e preços de referência. Cada venda termina num recibo que explica o valor, e as últimas vendas ficam na aba Mercado.
- **Mercado entre jogadores:** ordens com preço limite, casamento automático, IC retido e faixa regulada. A tela sugere o preço, mostra antes o que acontece na hora e compara com o país. O anúncio pode ter prazo de 1, 3 ou 7 dias.
- **"Vale a pena?" e metas:** lucro da semana, sobra por unidade, onde vender, em quantos dias o próximo nível se paga e as medalhas da empresa.
- **Funcionários NPC** (equipe completa rende +60% e recebe 20% do lucro do dia; sobem de Aprendiz a Mestre com treino e escolhem Automático, Produção ou Rapidez; [doc 46](46_PLANO_FUNCIONARIOS_E_PRECOS.md)), **falência e recuperação** (prazo, liquidação, lote devolvido, sem punição).
- **População virtual** que cresce por dia (4 dias = 1 ano), limita os empregos e move a demanda.

### 3.7 Tributos, orçamento e estabilidade (docs 15, 17, 18)
- **IC** retido em cada venda, **ILE** sobre o lucro no fechamento diário, com demonstrativo; **IPI** mensal de 0,5% sobre imóveis (primeira residência isenta, sem confisco).
- **Orçamento público:** 10 ministérios com conta e dotação, despesas a empresas (CNE) com aprovação de grandes valores, **Portal da Transparência** na aba Governo.
- **SNEE:** retrato diário da economia, inflação por cesta de referência, faixas de alerta (deflação, estável, atenção, alta) e **eventos econômicos** que modificam o jogo.

### 3.8 Simulador (doc 19)
- `pnpm sim` roda N dias com bots que usam as funções reais de domínio e confere o ledger todo dia. Última execução: 60 dias, 200 bots, nenhuma invariante violada; economia estável. Inclui a pesquisa.

### 3.9 Pesquisa e Desenvolvimento (Fase 6, fatia A e D; doc 20)
- **Árvore de 36 tecnologias** em 9 áreas, com pré-requisitos e efeitos tipados; a Defesa é sempre abstrata.
- **Instalações** (universidade e laboratório, com prédios 3D) dão vagas e **PP passivo** por hora (job horário); **PP ativo** pela atividade **Análise de Dados** (Đ com teto próprio, teto de PP por cidadão e por projeto).
- Financiamento pelo Tesouro via Ministério de Ciência e Tecnologia; fila nacional; **aceleradores de pesquisa** (menos para militar e estratégica); prazo mínimo real.
- **Efeitos reais já ligados:** produção por setor, redução do ciclo, margem do Mercado, velocidade e vagas de pesquisa, índice de saúde. Tela: aba **Ciência** em Governo.

### 3.10 Carreiras, XP, Biblioteca e Missões (Fase 4c; doc 21)
- **5 carreiras** (Cientista, Engenheiro, Industrial, Economista, Jurista) com 5 patentes; ingresso por **prova de admissão** (10 questões, 60%).
- **XP** (só inserção, não se compra, não vira Đ) por três fontes com teto diário próprio: **Quiz Profissional** (10 XP por acerto + aceleradores da área), **trabalho/missões** (20 XP) e **Biblioteca** (XP uma vez por conteúdo, só pela conclusão).
- **Missões diárias** conferidas no banco (quiz, Análise de Dados, obra, ciclo de produção, negociação no Mercado, Quiz Constitucional).
- **Salário diário** por carreira e patente, pago pelo Tesouro (de Đ50 a Đ500), e última patente em no mínimo 30 dias.
- **Promoção:** XP, missões, tempo na patente, **exame de promoção (80%)** e vaga; licença e retorno preservam o histórico. Tela `/carreiras` (Perfil → Carreiras e XP).

### 3.10b Participação popular, SNPP (Fase 4d; doc 23)

- Ciclos de votação em duas etapas: aprovar ou rejeitar (maioria simples dos votos válidos) e ordenar os aprovados (contagem de Borda). Aba **Votação** em Governo.
- **Voto secreto:** a participação (quem votou) fica separada da cédula (sem `user_id` e sem horário); as duas só inserção. Um cidadão, um voto; sem peso por riqueza ou PMC; sem recompensa nem penalidade.
- Cada proposta traz análise técnica, jurídica e orçamentária. Defesa, estratégia, nomeações, sucessão e pesquisas não civis não vão a voto.
- A fila de execução inicia as pesquisas aprovadas na ordem de prioridade. Trava opcional para exigir voto nas pesquisas civis (`snpp.require_vote_civil`, desligada).

### 3.10c Justiça cívica: SARC e SRR (Fase 4b; doc 24)

- **ILC** de 0 a 100 (começa em 100), classes A–E, calculado de movimentos imutáveis; privado e independente de Đ, XP, carreira e mérito.
- **SARC:** catálogo de infrações (I a V), caso com prova, notificação e prazo de defesa, decisão fundamentada de um admin, **três advertências equivalentes antes da penalidade** (categoria V direta). Sem sanção sem defesa e nunca só automática.
- **SRR:** recurso com prazos (15 e 30 dias; novas provas a qualquer tempo), efeito suspensivo, julgador diferente de quem abriu e decidiu, resultados deferido/parcial/indeferido/reaberto. **PNR** devolve os pontos depois da regularização e do período limpo. Tela `/justica`.

### 3.10d Homologação (Fase 4a; doc 25)

- Fila única para admins em `/homologacao`: despesas públicas, **indicações de mérito** e aviso dos recursos do SRR. Decisão motivada e auditada.
- Ao desbloquear uma tecnologia, os 3 maiores contribuintes de PP ativo (mínimo 20 PP) são indicados ao SRMC como `pendente`. Homologar concede o PMC (SRMC, doc 26). Promoções de carreira seguem automáticas.

### 3.10e SIFT e SRMC (Fase 4b, fechamento; doc 26)

- **ICF** (conformidade fiscal) de 0 a 100, classes A–E com tratamento por classe, sobre a mesma máquina de casos, defesa e recursos do SARC. Independente do ILC.
- **PMC** (mérito): só por indicação **homologada** (pesquisa ou cidadão), com categoria I–V (5/10/25/50/100), graus I–VI, certificado `MC-000001` e concessões imutáveis. Não vira Đ e não dá privilégio. Indicar e ver o PMC em `/justica`; homologar em `/homologacao`.

### 3.10f Alpha 1.0 (doc 40)

- Valores das etapas 1 a 5 do rebalanceamento de 23/12/2026, gravados uma vez e auditados: teto de Đ300 por dia, folha das empresas só sobre o lucro, impostos a cada 30 dias, vagas de pesquisa e efetivo vindo da população.
- Questionário de 8 perguntas encerrado em 29/12/2026. No lugar entrou a **pesquisa por aba** (doc 60): depois de 10 dias jogados, nota de 0 a 10, o que gostou, o que não gostou e ideias para cada aba, sem prêmio. A administração lê sem nomes em **Mais → Pesquisa por aba**.
- Painel **Alpha 1.0** com as respostas guardadas, checklist de 12 itens e valores fora dos documentos.

### 3.11 Operação
- **Worker (11 jobs):** heartbeat, renda diária (PRBC), expiração de sessões, conclusão de obras e de ciclos, fechamento diário com ILE, população, retrato da economia, pesquisa, IPI mensal e backup.
- **CI:** jobs `check` (testes e imagens Docker) e `apk` (Gradle).
- **Responsividade:** revisada em 320 e 360 px, sem rolagem lateral (abas com rolagem própria).

### Feed dos cidadãos (doc 28)

O Início é o Feed: cidadãos publicam texto e imagem, curtem, comentam e denunciam. A moderação (admin) decide as denúncias e pode abrir caso no SARC. Curtidas não afetam ILC, PMC, XP nem Đ. A criação é pelo botão + (editor em tela cheia; a foto entra inteira e cortar é opção; stories em 9:16). Também há stories de 24 h, publicações oficiais por ministério, perfil público, avisos de curtida e comentário e filtro de termos. Faltam push nativo e seguir pessoas.

### Navegação (doc 27)

**Plano do dia (doc 34):** próximo passo no Início, três áreas por dia valendo acelerador, sete primeiros passos, comemorações e painel de quantos cidadãos voltam.

**Habilidades civis (doc 34, seção 8):** 30 habilidades nas cinco carreiras, com efeito em obras, empresas, pesquisa e estudo.

**Editor e stories (doc 28, seção 9):** corte, filtros, ajustes, figurinhas, desenho e enquete; story em tela cheia com gestos, "Visto por" e curtida; legenda editável; perfil em mural.

**Feed (doc 28, seção 7):** visual limpo, câmera ou galeria, textos por cima da foto e menções com @.

**Esquadrões (doc 34, seção 10):** grupos de até 10 pessoas com meta semanal de dias completos.

**Medalhas (doc 34, seção 9):** 36 medalhas em cinco áreas, que a pessoa pode mostrar no Feed e no perfil.

**Conflito (doc 33):** mapa de guerra 3D (com as miniaturas do modelo do dono) com 27 províncias e 6 nações, combate em ciclos, bots, comando de divisões por patente, carreira militar, 20 serviços com cena animada (quatro por patente), ajuda na cena e três desafios finais, árvore de habilidades com ícones, sequência, medalhas e operação da semana.

Menu Início · Mundo · Conflito · Governo · Cidadão · Mais; aba Cidadão (indicadores e atalhos); bloco "Para você hoje" e contadores no menu.

### Layout (doc 35)

- Layout refinado em todas as telas desde a versão 2.2.0: dourado só na ação principal, imagens do próprio jogo e textos curtos.
- O cabeçalho respeita a barra de notificações do celular em todas as telas.

### Eventos da Democracia (doc 37)

- Agenda em Governo, com inscrição e vagas.
- A administração convoca pelo grupo do WhatsApp e avisa os inscritos no celular.

**Constituição e hino (doc 54):** resumo da Constituição por assunto em Governo, e o hino na entrada, em Governo e na promoção.

**Revisão da experiência (doc 50):** aviso na hora quando uma tarefa conta, balões e lista de lugares no Mundo, atalhos que abrem o lugar certo e provas de carreira explicadas.

**Manutenção (doc 51):** o admin fecha e reabre o jogo durante um deploy; os jogadores veem uma tela que volta sozinha.

### Avisos no celular (doc 36)

- Firebase no APK e avisos do navegador no PWA, inclusive no iPhone. A pessoa escolhe os assuntos, entre eles a promoção na carreira.
- Desligados até o dono cadastrar as chaves no worker e no GitHub.
- O admin exporta as configurações em arquivo.

### Seguir pessoas no Feed

- Botão Seguir no perfil público, contadores e abas **Para todos** e **Seguindo** no Início (doc 28, seção 6).

### Copa, projetos nacionais e conteúdo das carreiras

- **Copa Nacional de Inteligência** (`/copa`): prova única por edição, classificação por acertos e tempo, prêmio em Đ e PMC após homologação e Hall permanente (doc 31).
- **Projetos nacionais** (`/projetos`): metas coletivas com o trabalho diário das carreiras e 100 XP na conclusão (doc 32).
- **Conteúdo das carreiras** (`/admin/carreiras`): o admin cria, edita e desativa perguntas e textos da Biblioteca.

### Infiltrados, o jogo dos espiões (doc 39)

- Partidas de 5 a 10 pessoas em salas com chave, na horizontal: papéis secretos, 8 tarefas sorteadas, custódia, assembleia com voto e fim.
- Tarefas com o visual de cada sala, som e animação: conferir papéis, ajustar a câmera, arrumar a estante, achar a cédula falsa e outras.
- Prêmio de 1 acelerador por partida, até 10 por dia. O Đ fica desligado até o dono definir os tetos por dia e por semana.
- Sabotagens (luzes, portas e alarme), dossiê com pistas verdadeiras, texto livre com filtro e regras que quem cria a sala ajusta.
- Aparência do soldado com 44 itens em seis partes (17 livres), medalhas, silenciar, denunciar, moderação e painel das partidas.
- Aberto a todos: atalho em Jogos, salas abertas sem chave, sons e o Arquivo Nacional no Mundo (o admin precisa colocá-lo no mapa atual).
- Falta: jogar em celulares de verdade e gerar o APK que gira a tela.

## 4. O que falta (resumo)

| Área | Falta |
| --- | --- |
| **Fase 3 — Feed e comunidade** | Notificação push, carrossel, resumo semanal por ministério. |
| **Fase 4a — restante** | Mais origens na fila de homologação (certificados, conteúdo), catálogo de tipos de evento de pontuação, contador de pendências. |
| **Fase 4b — restante** | Detecção automática de inconsistências fiscais, ICF por empresa, Ordem Nacional do Mérito, CIA e papéis de admin separados. |
| **Fase 4c — restante** | Folha dos servidores com IR na fonte, revisão do conteúdo por especialistas. |
| **Fase 5 — restante** | IR (F5-3, espera renda de cidadão empregado) e aceleradores de área para mais fontes. |
| **Fase 7 — Defesa e diplomacia** | 1ª fatia pronta (doc 33). Faltam: produção militar das empresas, diplomacia, grupos, força aérea e naval. |
| **Fase 8 — Vida própria** | NPCs/assistentes, economia avançada. |
| **Mundo** | Mais setores e tipos de prédio, popup dos prédios de pesquisa, vínculo prédio↔instalação na tela do admin. |
| **Produto** | Aprovar os valores ilustrativos da economia, da pesquisa e das carreiras (docs 19, 20, 21); criar o Client ID Android do Google e gerar o APK 2.1.0; confirmar o domínio e o HTTPS do serviço `ilc` (erro `ERR_CONNECTION_ABORTED`); revisão jurídica e de conteúdo dos bancos de perguntas. |

## 5. Pendências do dono (ações fora do código)

1. Aprovar ou ajustar os valores ilustrativos (economia: doc 19 §5; pesquisa: doc 20; carreiras: doc 21).
2. Fazer os sete dias de teste da Alpha e marcar o checklist (doc 40).
3. Criar o Client ID Android (SHA-1 da keystore existente, alias `ilc`) e disparar o workflow `android-apk.yml`.
4. Reimplantar `ilc-api`, `ilc-worker` e `ilc` no Easypanel (as migrations 0011 a 0024 rodam quando a API sobe).
5. Corrigir o serviço, o domínio ou o HTTPS do `ilc` se o `ERR_CONNECTION_ABORTED` persistir.

## 6. Onde está cada coisa

Veja a tabela de documentos no `CLAUDE.md` (seção 2) e no `README.md`. Histórico completo e decisões: `docs/09_REGISTRO_DE_ACOES.md`. Plano das fases 5 e 6: `docs/16_PLANO_FASES_5_E_6.md`.
