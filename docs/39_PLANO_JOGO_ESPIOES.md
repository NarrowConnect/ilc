# 39. Plano: jogo dos espiões (nome provisório: "Infiltrados")

Pedido do dono em 23/12/2026: um jogo de dedução em grupo dentro do app, com espiões entre os Democratas, em salas criadas com chave, usando os bonequinhos do Conflito com personalização. **As seis etapas estão prontas e o jogo está aberto a todos os cidadãos. Falta medir em celulares de verdade.** O dono aprovou o serviço separado em 23/12/2026 e, no mesmo dia, trocou a partida da vertical para a **horizontal**.

O gênero (um grupo trabalha e alguns sabotam em segredo) é livre. Nomes, arte, mapa, sons, textos e as regras próprias da seção 1 são originais; não copiamos nada do Among Us.

## 0. Como ficou a etapa 1

![Entrada e sala de espera](assets/espioes/salas.jpg)

- **Serviço `apps/rooms`:** `rooms.ts` tem as regras das salas, sem rede; `server.ts`, a conexão; `main.ts`, a subida. Regras comuns ao celular e ao servidor ficam em `packages/shared/src/spy.ts`.
- **Entrada:** `POST /spy/ticket` entrega um bilhete que vale uma vez, por 30 segundos (tabela `spy_tickets`, só com o resumo dele). O bilhete vai na primeira mensagem, nunca no endereço. O serviço não precisa do `JWT_SECRET`.
- **Quem está na sala** aparece por número e apelido. O id da conta não sai do servidor.
- **Queda:** 45 segundos para voltar ao mesmo lugar, inclusive depois de trocar de tela ou recarregar.
- **Proteções:** 10 chaves erradas a cada 10 minutos, 20 mensagens por segundo, 300 salas, e corte de quem não se apresenta em 5 segundos ou some da rede.
- **Serviço fora do ar:** ele dá sinal de vida a cada 30 segundos. Sem sinal, a tela mostra "Salas fechadas". O resto do app não é afetado.
- **Quem vê:** todos os cidadãos (etapa 6). Quem recebe o convite entra por `/infiltrados#CHAVE`.
- **Reiniciar o serviço fecha as salas**, inclusive as que estão em partida. Publique a `ilc-salas` num horário vazio.

**Conferido:** 13 testes, um deles com 10 conexões na mesma sala e uma caindo e voltando; e duas pessoas no navegador, com o serviço reiniciado no meio. **Falta:** celular de verdade e a passagem da conexão pelo proxy do Easypanel.

**Colocar no ar:** doc 11, seção 4.6.

### 0.1 Testar sem conta e pedir melhorias

![Painel de teste e relato](assets/espioes/teste.jpg)

Pedido do dono em 23/12/2026: uma forma de entrar para testar, validar e pedir melhorias.

- **Link de teste** (Mais → **Infiltrados**, aba Testes, `/admin/testes`): vale 1, 7 ou 30 dias e pode ser cancelado. Quem abre `/teste#…` escolhe um nome e entra. No computador, **cada aba é uma pessoa**.
- **Não é um login sem senha.** O app é público, então o link não cria sessão, conta, Đ nem cidadão: só pega bilhete das salas e manda relato. O banco guarda só o resumo do link, e criar ou cancelar vai para a auditoria.
- **Conexão estável (24/12/2026):** o celular pergunta a cada 2 segundos se a sala está viva e troca a conexão depois de 6 segundos de silêncio, ou em 2,5 segundos quando a rede muda ou o app volta à frente. Bilhete ou abertura que não responde em 8 segundos é tentado de novo. Tarefa, voto e "pronto" feitos na queda são reenviados na volta, por até 25 segundos. O servidor aceita duas conferências perdidas antes de desligar e não expulsa quem recebeu a rede de volta com mensagens acumuladas. Em rede irregular, o deslizar dos outros bonecos usa um atraso maior, que volta ao normal sozinho.
- **Painel de teste** (ícone de inseto): para a administração e quem veio pelo link. Mostra tempo de resposta, posição da tela e registro; adiciona **jogadores de teste** e simula uma queda de 5 segundos. O servidor confere a permissão.
- **Jogadores de teste** ocupam lugar e ficam prontos. Não assumem a sala nem a seguram aberta. Na etapa 3, precisam aprender a jogar.
- **Relatar erro ou melhoria:** qualquer pessoa no jogo. Vão junto aparelho, tela e registro, e a tela avisa. Até 200 relatos por link.
- **Copiar todos** junta os relatos abertos num texto, para colar na conversa de desenvolvimento.

Código: `packages/core/src/spy.ts`, `apps/api/src/routes/spy-tests.ts`, `apps/web/src/spy/`, migration `0044_teste_espioes`. Antes de abrir o jogo a todos, decidir se os links de teste continuam.

### 0.2 Etapa 2: andar pelo Arquivo

![Ronda com a tela em pé, desenhada na horizontal](assets/espioes/ronda.jpg)

- **Começar:** quem criou a sala, com 5 pessoas e todos prontos. Com as ferramentas de teste, sem mínimo. Encerrar leva todos de volta à espera.
- **Mapa** (`packages/shared/src/spy-map.ts`): 40 por 25 casas, nove salas em volta de corredores e duas passagens escondidas. As contas de parede, passo e visão são as mesmas no celular e no servidor.
- **Servidor** (`apps/rooms/src/match.ts`): recebe só a direção e responde 10 vezes por segundo. **Quem está fora da visão não é enviado.** Sem notícia do celular por 1,2 segundo, o boneco para.
- **Celular** (`apps/web/src/spy/`): o meu boneco anda na hora e é corrigido de leve; os outros aparecem com 0,16 segundo de atraso, para o movimento ficar liso. O escuro cobre o que não se vê.
- **Tela deitada:** com o celular em pé, tudo é desenhado girado. "Tela cheia" aparece onde o navegador permite e tenta girar de verdade. O relato abre em pé, por causa do teclado.
- **Celular lento:** três segundos seguidos abaixo de 40 quadros reduzem a nitidez sozinhos.
- **Jogadores de teste** passeiam pelas salas, para medir com 10 bonecos.
- **Limite de mensagens:** 20 por segundo com folga de 100, porque a rede móvel segura mensagens e as entrega juntas.

**Conferido:** regras do mapa, rede lenta simulada, e a ronda no navegador em pé e deitada, com 10 bonecos, queda e volta. Cada pessoa recebe cerca de 1 KB por segundo.

**Falta medir num celular simples, em rede móvel**, que é o critério desta etapa. Como medir: crie a sala, adicione 9 jogadores de teste, comece, ande por um minuto e envie um relato pelo painel. Ele leva os quadros por segundo e o tempo de resposta. Boa medida: média acima de 40 quadros e resposta abaixo de 150 ms.

### 0.3 Etapa 3: a partida e o prêmio

![Ronda, tarefa, assembleia e fim](assets/espioes/partida.jpg)

- **Partes:** papel (6 s), ronda (8 min no total, sem contar assembleias), assembleia (75 s), resultado (7 s) e fim (30 s na tela, e a sala volta à espera).
- **Infiltrados:** 1 até 7 pessoas, 2 a partir de 8. Ninguém morre: a pessoa fica **sob custódia** até a assembleia e depois observa. As tarefas dela continuam valendo.
- **Fim:** todas as tarefas feitas, infiltrados afastados, infiltrados em número igual ao dos guardas, tempo esgotado (vitória dos infiltrados) ou gente demais saindo.
- **Assembleia:** o total de votos aparece; quem votou em quem, não. Empate, branco na frente ou silêncio não afastam ninguém.
- **Sino:** uma vez por pessoa, 15 segundos depois de cada começo de ronda.

**Oito tarefas** (pedido do dono, 23/12/2026), só com toques:

| Tipo         | O que se faz                                                     | Lugares                    |
| ------------ | ---------------------------------------------------------------- | -------------------------- |
| `carimbar`   | Conferir 4 papéis e aprovar ou recusar                            | Carimbos, Sala de leitura  |
| `sintonizar` | Igualar duas ondas, ou deixar a câmera nítida                     | Rádio, Vigilância          |
| `cofre`      | Decorar e digitar a senha                                         | Cofre, Vigilância          |
| `ordenar`    | Tocar as pastas, ou os livros, do menor número ao maior           | Fichário, Acervo           |
| `pares`      | Juntar envelopes, ou fichas, com o mesmo símbolo                  | Sala de leitura, Fichário  |
| `fios`       | Ligar cada fio ao seu par                                         | Depósito, Rádio            |
| `energia`    | Deixar as chaves como as luzes pedem; o cabo mexe também na vizinha | Depósito, Acervo         |
| `falso`      | Achar o carimbo, ou a cédula, com defeito, três vezes             | Carimbos, Cofre            |

A aparência e os desafios mudaram na revisão da seção 0.7.

**O sorteio:** cada partida escolhe um dos dois lugares de cada tipo, e cada pessoa recebe 6 dos 8 tipos. O conteúdo de cada tarefa também muda a cada vez. O servidor confere o lugar e o tempo mínimo de 3 segundos.

**Equilíbrio:** `pnpm --filter @nd/rooms sim` joga partidas inteiras só com jogadores de teste. A espera entre prisões depende do número de pessoas (`SPY_ARREST_WAIT`); com ela, os guardas venceram entre 49% e 59% de 150 partidas em cada tamanho de sala. Pessoas de verdade conversam e desconfiam melhor: rever depois das primeiras partidas.

**O que nunca sai do servidor** (com teste): o papel dos outros, quem foi preso antes da assembleia, a posição de quem está fora da visão e quem votou em quem.

**Prêmio** (`settleSpyMatch`, decisão do dono de 23/12/2026):

| Parâmetro                      | Valor | Status      |
| ------------------------------ | ----- | ----------- |
| `spy.accelerators_per_match`   | 1     | aprovado    |
| `spy.accelerators_daily_cap`   | 10    | aprovado    |
| `spy.reward_per_match`         | Đ10   | ilustrativo |
| `spy.reward_daily_cap`         | 0     | **pendente** |
| `spy.reward_weekly_cap`        | 0     | **pendente** |
| `spy.min_match_seconds`        | 120   | ilustrativo |
| `spy.same_group_daily`         | 10    | ilustrativo |
| `spy.text_block_days`          | 7     | ilustrativo |

- O acelerador é universal e vem ganhando ou perdendo.
- **Đ só começa a ser pago quando os dois tetos forem maiores que zero** em Perfil → Configuração. É um teto próprio, fora do teto diário geral. A semana vai de segunda a domingo.
- Sem prêmio: partida com jogador de teste ou link de teste, com menos de 5 pessoas, com menos de 2 minutos, para quem saiu ou para quem não fez nada.
- Cada partida é paga uma vez só, mesmo que o registro se repita. Fica em `spy_matches` e `spy_players`.

### 0.4 Etapa 4: sabotagens, dossiê, texto e regras

![Sabotar, luzes apagadas, alarme e dossiê](assets/espioes/sabotagem.jpg)

**Sabotagens.** Só o infiltrado, 25 segundos depois do começo e depois 35 segundos após cada uma acabar. Uma por vez.

| Sabotagem | Efeito                                                        | Como acaba                                             |
| --------- | ------------------------------------------------------------- | ------------------------------------------------------ |
| Luzes     | Guardas enxergam menos da metade; infiltrados, igual          | Conserto no Depósito, ou 30 s                          |
| Portas    | Fecham a sala escolhida; porta com alguém no vão fica aberta  | Sozinhas, em 10 s                                      |
| Alarme    | Em 45 s, os infiltrados vencem                                | Dois painéis, na Vigilância e no Acervo, ou assembleia |

- Porta trancada não gera aviso para os guardas: descobre quem chega nela.
- Com o alarme tocando, o sino não funciona. Avisar uma prisão, sim.
- O conserto usa a mesma janela das tarefas e não conta como tarefa.

**Dossiê.** A cada duas tarefas, o guarda ainda ativo recebe uma pista **verdadeira**, que só o celular dele recebe: onde um infiltrado esteve, onde alguém foi preso, ou um grupo de três nomes com pelo menos um infiltrado. As pistas ficam no mapa e na assembleia. Quem conta uma pista pode mentir: o servidor não confirma nada.

**Texto livre** na assembleia, até 140 letras, com o filtro de termos do Feed no servidor. A janela de escrever abre em pé, por causa do teclado.

**Regras da sala**, só para quem criou: 4, 6 ou 8 tarefas; assembleia de 45, 75 ou 120 s; espera curta, normal ou longa entre prisões; sabotagens, pistas e texto livre. Não mudam o prêmio. O servidor compensa a espera entre prisões conforme as tarefas e as sabotagens.

**Equilíbrio** (200 partidas por tamanho de sala, só jogadores de teste, vitórias dos guardas):

| Regras                     | Vitórias dos guardas |
| -------------------------- | -------------------- |
| Padrão                     | 49% a 56%            |
| 4 tarefas                  | 46% a 70%            |
| 8 tarefas                  | 40% a 54%            |
| Sem sabotagens nem pistas  | 44% a 57%            |

O maior desvio é a sala de 7 com 4 tarefas. As partidas de teste duram de 2 a 4 minutos porque ninguém conversa. Só o painel da seção 0.5 mostra o equilíbrio com pessoas.

### 0.5 Etapa 5: aparência, medalhas e moderação

![Regras, aparência, sala e moderação](assets/espioes/comunidade.jpg)

- **Meu soldado:** seis partes para escolher e o número preferido, que traz a cor (seção 0.9).
- **Medalhas:** Primeira ronda, Guarda noturno (25 partidas), Olho vivo (10 vitórias como guarda) e Agente duplo (5 como infiltrado).
- **Plano do dia:** uma partida terminada, valendo prêmio, conta como jogo do dia.
- **Silenciar:** vale só no aparelho de quem silenciou, até sair da sala.
- **Denunciar:** pela conversa ou pela sala de espera. Vai o motivo e só o que quem denuncia ouviu. Uma por pessoa em cada partida, até 10 por dia. Não vale para contas de teste.
- **Moderação** (`/moderacao`, aba Infiltrados): quem faz parte do caso não decide. Procedente deixa a pessoa só com frases prontas por `spy.text_block_days` (7) dias e pode abrir caso no SARC. Vai para a auditoria.
- **Mesmo grupo:** depois de `spy.same_group_daily` (10) partidas no dia com metade ou mais das mesmas pessoas, a partida não dá prêmio nem conta para medalhas.
- **Painel** (Mais → Infiltrados, aba Partidas): vitórias por tamanho de sala, como as partidas terminam, prêmios pagos e denúncias, dos últimos 14 dias.

### 0.6 Etapa 6: aberto a todos

![Arquivo Nacional no Mundo e salas abertas](assets/espioes/mundo.jpg)

- **Arquivo Nacional** (`arquivo`, 3×2, um por mapa): popup → **Jogar**. Mapa novo já nasce com ele. **No mapa que já existe, o admin precisa colocá-lo** pelo editor do Mundo, em Instituições.
- **Salas abertas:** quem cria a sala liga "Sala aberta" e ela aparece na entrada até encher ou começar. Contas de teste não abrem sala.
- **Chamar no grupo:** só a administração, no grupo oficial do WhatsApp, com o mesmo intervalo dos Eventos. Todos continuam com o botão WhatsApp, para os próprios contatos.
- **Sons** feitos pelo aparelho, sem arquivo (`sound.ts`), com botão para desligar na sala. Nenhum som revela o que a pessoa não veria.
- **Girar a tela no Android:** `LandscapePlugin`. Só vale num **APK novo**; no atual, o desenho girado continua funcionando.

**Conferido:** testes automáticos de sabotagem, dossiê, texto, denúncia, mesmo grupo, aparência e convocação; todas as telas no navegador, com o celular deitado e em pé. **Não conferido:** celular de verdade, sons ouvidos por uma pessoa, giro nativo e envio ao grupo real.

### 0.7 Revisão das tarefas

![Tarefas com o visual de cada sala](assets/espioes/tarefas.jpg)

Pedido do dono em 23/12/2026: aplicar as três melhorias recomendadas.

- **Visual de cada lugar:** as 16 tarefas têm aparência própria: papéis com selo de cera, livros na estante, pastas, envelopes lacrados, câmera do corredor, cédulas de Đ, quadro de energia. O lugar vem do `id` da tarefa (`Tasks.tsx`).
- **Resposta ao toque:** marca do carimbo no papel, faísca nos fios, tecla que afunda, erro que treme e um som curto para cada ação (`sound.ts`). Quem pede menos movimento no aparelho não vê as animações.
- **Carimbar:** agora é decidir. Processo precisa de assinatura e selo; empréstimo, do livro certo. Há sempre pelo menos um papel para aprovar e um para recusar. Errar mostra o carimbo e troca o papel.
- **Energia:** 5 chaves, e mexer numa mexe também na da direita. Sempre dá para resolver da esquerda para a direita em 3 toques (`puzzles.ts`, com teste). O conserto da sabotagem das luzes não tem cabo, porque é urgente.
- **Achar o falso:** três defeitos diferentes, um por rodada.

**Equilíbrio de novo** (200 partidas por tamanho, vitórias dos guardas). Os jogadores de teste demoram 2 s a mais em carimbar e energia; é uma estimativa. A espera entre prisões com 8 tarefas subiu de 1,45 para 1,6.

| Regras    | Vitórias dos guardas |
| --------- | -------------------- |
| Padrão    | 43% a 55%            |
| 4 tarefas | 38% a 66%            |
| 8 tarefas | 47% a 65%            |

**Conferido:** as 16 tarefas e os consertos resolvidos no navegador, com acerto e com erro, em telas de 740 e 640 px. **Não conferido:** diversão com pessoas de verdade e os sons num celular.

### 0.8 Toque e tamanho de tela

Pedido do dono em 23/12/2026: melhorar mais a responsividade e o toque das ações.

- **Dois polegares:** as ações valem quando o dedo encosta (`tap`, em `spy/tap.ts`), não no `click`, que o celular não gera para o segundo dedo. Antes, quem andava não conseguia prender, avisar nem abrir tarefa. Teclado e leitor de tela seguem agindo pelo `click`. **Botão novo da partida usa `{...tap(agir)}`.**
- **Direcional** (`Stick.tsx`): desenha sem refazer a tela a cada movimento, a base segue o polegar e inverter pede pouco dedo. Sair do lugar e parar são avisados ao servidor na hora.
- **Botões redondos** crescem com a tela, de 60 a 96 px, e a área de toque passa do desenho.
- **Tarefas** crescem no tablet e encolhem em tela baixa sem rolar: tudo nelas usa `--p` no lugar de `px` (`Spy.css`). `cqh` e `cqw` medem o jogo, mesmo com o desenho girado; `vh` e `vw`, não.
- **Janelas:** tarefa não fecha com toque fora, para não perder o que foi feito; fecha no X, puxando ou no botão voltar (`Sheet` com `solid`). Puxar para fechar também funciona com o jogo girado. Toda janela da partida tem o X, porque em celular pequeno não sobra fora para tocar. O toque que abre uma janela não a fecha mais, no app todo.
- **Assembleia** em tela baixa mostra as 10 pessoas de uma vez. Sair da ronda traz "Continuar" sempre à vista. No mapa, as tarefas que faltam vêm primeiro.
- **Tremor** curto ao agir e ao errar. No Android vale no navegador; no app, a partir de um **APK novo** (permissão `VIBRATE`). No iPhone não há.

**Conferido** no navegador, com toque simulado de um e de dois dedos, em 568×300, 640×280, 740×360, 1024×768 e 360×740 (girado). **Não conferido:** celular de verdade.

### 0.9 Mais personalização do soldado

![Itens da aparência](assets/espioes/aparencia-itens.jpg)

A tela **Meu soldado** abre nos Infiltrados e no Conflito (aba Evolução). O soldado é um só.

| Parte | Livres | Ganhos jogando |
| --- | --- | --- |
| Uniforme | Recruta | Veterano, Comandante |
| Pintura | Cor do número, Areia, Floresta, Gelo, Grafite, Terra | Cobre, Esmeralda, Noite, Rubi, Prata, Ouro |
| Cabeça | Boné, Gorro, Capacete de obra | Capelo, Cartola, Chapéu, Quepe, Fones, Louros |
| Rosto | Óculos, Bigode, Lenço | Óculos de festa, Monóculo, Visor de vigia |
| Costas | Mochila, Tubo de mapas | Rádio, Capa, Bandeira, Asas, Mochila a jato |
| Companhia | Passarinho, Cachorro | Capivara, Gato, Coruja, Raposa, Drone |

- **Como se ganha:** partidas e vitórias dos Infiltrados, serviços militares, plano do dia completo, quizzes, obras e carreiras. A lista e os números ficam em `packages/shared/src/spy-look.ts` (`LOOK_PARTS`).
- **Regras:** nada se compra, nada dá vantagem e o servidor confere o que foi liberado. Tocar num item bloqueado mostra como ele fica e o que falta; só não deixa salvar.
- **Cor do número:** a boina e as faixas seguem sempre a cor da pessoa, mesmo com pintura, para ninguém ser confundido na partida.
- **Banco:** migration `0047` (`spy_looks.items`). O acessório único de antes continua valendo e vira item da cabeça ou das costas (`wholeLook`).
- **Decisões tomadas na entrega (o dono pode mudar):** boné e mochila passaram a ser livres; as metas de cada item; no mapa de guerra as tropas continuam com o visual da nação.

### 0.10 Trancos ao andar e ao abrir tarefa

Relato do dono em 31/12/2026, com vídeo do celular e 40 ms de resposta. Medido no vídeo, quadro a quadro:

- **Tranco a cada 100 ms ao sair do lugar ou virar.** O servidor avisa a posição 10 vezes por segundo, e o celular aplicava a correção inteira num quadro só. O atraso da rede também era contado a mais (`ping + 60`), então quase toda virada gerava correção. Agora ela se espalha pelos quadros (`EASE_S`) e o atraso desconta o meio retrato que o servidor adianta (`AHEAD_MS`). Na simulação, o maior tranco caiu de 6,5 para menos de 0,5 pixel por quadro.
- **Parada de cerca de 0,1 s ao abrir uma tarefa**, nas duas primeiras. O processador quase não trabalha nessa hora; a suspeita é a placa de vídeo, que desenhava o mapa inteiro por trás da janela. Agora, com janela aberta, o mapa espera 0,35 s e depois se redesenha 10 vezes por segundo (`setCovered`). **Só o celular confirma.**
- **Peças criadas no meio da ronda:** placas de nome, acessórios e materiais passam a ficar prontos no começo (`warm`).
- **Tela refeita sem motivo:** o medidor de quadros refazia a partida inteira a cada segundo. Não refaz mais.

Regra: nada que mude várias vezes por segundo passa pelo React em `Match.tsx`, e correção de posição nunca é aplicada de uma vez. Teste em `motion.test.ts`. Só o serviço `ilc`; a `ilc-salas` não muda.

## 1. O jogo

De 5 a 10 cidadãos guardam o **Arquivo Nacional** por uma noite. A maioria é **Democrata**; 1 ou 2 são **infiltrados** de uma nação rival. A partida dura de 6 a 10 minutos.

| Lado            | Objetivo                                                                 | Como vence                                                          |
| --------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| **Democratas**  | Cumprir as tarefas do prédio e descobrir quem mente                      | Terminam as tarefas ou afastam todos os infiltrados                 |
| **Infiltrados** | Fingir que trabalham, sabotar e tirar guardas de ação                    | Igualam o número de Democratas ativos ou completam uma sabotagem grave |

**Uma rodada:**

1. **Ronda.** Todos andam pelo prédio e fazem tarefas curtas. O infiltrado pode **prender** um guarda sozinho (com espera entre usos), apagar as luzes, trancar portas ou disparar o alarme.
2. **Descoberta.** Quem acha um guarda preso, ou toca o sino do salão, convoca a **assembleia**.
3. **Assembleia.** Conversa com tempo contado e voto. O mais votado é **afastado**. Empate não afasta ninguém.
4. Quem saiu vira **observador**: termina as próprias tarefas e conversa só com outros observadores.

**O que torna o jogo nosso:**

- **Dossiê.** Cada tarefa cumprida pode render uma pista verdadeira, mas parcial, como "um infiltrado passou pela ala leste". Quem recebe decide se conta.
- **Voto secreto**, como no SNPP: a assembleia vê o total, não quem votou em quem.
- **Tom sem violência.** Ninguém morre: guardas são presos e soltos no fim.

**Tarefas**, de 5 a 15 segundos cada: carimbar processos, ligar os emblemas dos ministérios (do jogo Memória), ajustar o rádio, conferir o cofre, organizar fichas. Funcionam com um polegar.

## 2. Telas: partida na horizontal

- **Entrada:** Criar sala, Entrar com chave e Como jogar. Fica em **Jogos** e, depois, num prédio do Mundo.
- **Sala:** a chave grande, com copiar e compartilhar pelo WhatsApp; os bonequinhos em fila; Estou pronto; e as regras, que só quem criou a sala muda.
- **Partida, na horizontal:** câmera do alto seguindo o seu guarda. Direcional no polegar esquerdo e **um** botão de ação no direito, que muda conforme o lugar. A barra das tarefas fica no alto.
- **Assembleia, na horizontal:** pessoas e voto à esquerda, conversa à direita. As frases prontas vêm primeiro, porque o teclado cobre quase toda a tela deitada.
- **Entrada e sala de espera continuam em pé**, como o resto do app: é onde se digita e se compartilha a chave.
- **Câmera, relógio e botões do celular** ficam nas laterais quando ele deita. Use `--safe-left` e `--safe-right`, de `tokens.css`.
- **Voltar do celular:** sempre pergunta antes de sair da partida.

### Como a tela deita

| Onde                      | Situação hoje                                                             | Solução                                                             |
| ------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| APK                       | Não trava a posição: acompanha o celular, se a pessoa deixou girar        | Plugin nativo pequeno que deita só durante a partida (**APK novo**) |
| Android, pelo navegador   | O app instalado pelo site fica em pé (`orientation: portrait`)            | Tela cheia e pedido de giro ao navegador, quando ele aceita         |
| iPhone                    | Não dá para contar com o giro pedido pelo site                            | Desenho girado pela própria tela                                    |

**Desenho girado:** se a tela continuar em pé, a partida é desenhada deitada e a pessoa só vira o celular. Funciona em todos, inclusive no APK 2.3.0 e com o giro bloqueado, então **o jogo não depende do APK novo**; o plugin só melhora. O direcional e os toques precisam girar junto, e o texto livre da assembleia abre em pé, para acompanhar o teclado. A etapa 2 começa por aqui.

## 3. Salas e chave

- Chave de **6 caracteres**, sem os que se confundem (0 e O, 1 e I). Vale enquanto a sala existir.
- Limite de tentativas de chave por pessoa, para ninguém adivinhar salas.
- Quem criou pode retirar alguém e fechar a sala. Se sair, outra pessoa assume.
- **Queda de conexão:** 45 segundos para voltar ao mesmo lugar. Depois, a pessoa vira observadora.
- Sala vazia por 5 minutos se fecha.
- Sala pública, sem chave, fica para depois: precisa de gente suficiente ao mesmo tempo e de mais moderação.

## 4. Bonequinhos e personalização

Base pronta: `apps/web/src/conflict/assets/tropas.glb` (180 KB), com três uniformes e três poses, de 1.046 a 1.300 triângulos por boneco. Dez bonecos somam no máximo 13 mil.

| Item             | Primeira versão                                          | Depois                                                          |
| ---------------- | -------------------------------------------------------- | --------------------------------------------------------------- |
| Cor da armadura  | 10 cores, uma por pessoa, com **número no peito**        | Combinações de duas cores                                       |
| Uniforme         | Recruta, veterano e comandante, como aparência           | Uniformes das carreiras civis                                   |
| Acessório        | Boné, mochila, capelo, chapéu, bandeira e louros         | Acessórios de temporada                                         |
| Andar            | Alterna "parado" e "marcha", com um balanço              | Pose de tarefa e de preso                                       |

O número existe para quem não distingue cores. A aparência **nunca** dá vantagem. Acessórios vêm de partidas, medalhas e carreiras, nunca de dinheiro real.

O doc 08 diz que nenhum jogador representa um soldado. Isso continua valendo no Conflito; aqui o boneco é a pessoa, por pedido do dono.

## 5. Tempo real

Hoje o app só faz pedidos comuns à API. Este jogo precisa de uma conexão aberta (**WebSocket**).

```
celular ──WebSocket──> nginx (web) ──> serviço "salas" ──> Postgres (só o resultado)
```

- **Serviço próprio (recomendado):** `apps/rooms`, um terceiro serviço ao lado da API e do worker. Uma sala com problema não derruba a carteira nem o login, e reimplantar a API não encerra partidas.
- **Sala na memória** de um processo. Reimplantar esse serviço encerra as partidas em andamento, então ele avisa e espera as que já começaram. Começamos com **uma** instância; várias exigiriam direcionar cada chave para a instância certa.
- **Ritmo:** o servidor calcula 10 vezes por segundo e o celular suaviza o movimento.
- **nginx:** `apps/web/nginx.conf.template` repassa `/salas` ao serviço (`ROOMS_UPSTREAM`). No Easypanel, falta conferir o proxy.
- **Entrada:** a API entrega um **bilhete** de uso único e vida curta. O token de sessão nunca vai no endereço da conexão, que pode parar em log.

### O servidor manda

- O celular envia só a **intenção** (direção, usar, votar). Posição, distância, espera entre usos, tarefas e voto são conferidos no servidor.
- **O papel dos outros nunca chega ao celular**, nem a posição de quem está fora da visão. Se chegasse, um aplicativo alterado mostraria os espiões.
- As pistas só chegam a quem as ganhou.
- Limite de mensagens por segundo; quem passa é desconectado.

### O que fica guardado

`spy_matches` (regras, começo, fim e lado vencedor), `spy_players` (pessoa, papel, resultado) e `spy_looks` (aparência). A conversa fica só durante a partida; se houver **denúncia**, o trecho é guardado para a moderação.

## 6. Recompensa e abuso

Sala fechada entre amigos é fácil de combinar, então o prêmio precisa ser pequeno e limitado:

- **Decidido em 23/12/2026:** Đ e um acelerador por partida, até 10 aceleradores por dia. Tetos de Đ por dia e por semana a definir (seção 0.3). Contar no plano do dia e medalhas ficam para a etapa 5.
- Só vale partida com 5 pessoas ou mais e duração mínima, com teto por dia.
- Jogar com as mesmas pessoas muitas vezes no dia deixa de contar.
- Todo número entra em `settings`, com status `ilustrativo`.

## 7. Conversa e convivência

- **Frases prontas** ("Eu estava no cofre", "Vi alguém na ala leste") e texto livre com o filtro de termos do Feed.
- Silenciar uma pessoa, denunciar e retirar da sala.
- Sem voz na primeira versão: quem quiser usa a chamada do WhatsApp.
- Quem teve denúncia procedente no jogo só usa frases prontas por alguns dias (seção 0.5).

## 8. Etapas

| Etapa | Entrega                                                                                       | Como saber que ficou pronta                                              |
| ----- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| **1** ✅ | Serviço de salas, bilhete, chave, sala de espera e volta depois da queda                      | 10 conexões na mesma sala; cair e voltar ao mesmo lugar                  |
| **2** ✅ falta medir | Tela deitada, mapa do Arquivo, bonequinhos com cor e número, andar com paredes e visão                      | **Medido num celular simples**, com 10 bonecos e em rede móvel           |
| **3** ✅ | Papéis, 8 tarefas, prender, assembleia, voto e fim de partida: **já dá para jogar**           | Partidas completas com robôs de teste e uma com pessoas de verdade       |
| **4** ✅ | Sabotagens, dossiê, texto livre com filtro e regras ajustáveis                            | Nenhum lado vence muito mais que o outro nas partidas de teste           |
| **5** ✅ | Personalização, acessórios, medalhas, plano do dia, denúncia e painel do admin                | Regras de abuso com teste automático                                     |
| **6** ✅ | Prédio no Mundo, convite pelo grupo dos Eventos, sons, salas públicas                         | Depois de ver o uso real                                                 |

As etapas 1 e 2 vêm primeiro porque trazem o maior risco: conexão e fluidez no celular. Se a etapa 2 não ficar boa num aparelho simples, o caminho é trocar o 3D por imagens dos bonecos vistas do alto, sem refazer o servidor.

Tudo chega pelo site, então **não exige APK novo**. Para o Android girar a tela sozinho, sim (seção 2).

## 9. Decisões do dono

| Pergunta                         | Recomendado                                       | Bloqueia |
| -------------------------------- | ------------------------------------------------- | -------- |
| Criar um serviço novo no Easypanel? | **Sim, aprovado em 23/12/2026** | Etapa 1  |
| Quantas pessoas por sala?        | **5 a 10**, com 1 infiltrado até 7 e 2 a partir de 8 | Etapa 3 |
| Nome do jogo                     | **Infiltrados**                                   | Etapa 3  |
| Tom                              | **Prender e afastar**, sem morte. **Aprovado em 23/12/2026** | Etapa 3  |
| Conversa                         | **Frases prontas e texto com filtro**             | Etapa 3  |
| Prêmio                           | **Decidido em 23/12/2026:** Đ + 1 acelerador por partida, até 10 por dia. Faltam os tetos de Đ | Etapa 3  |
