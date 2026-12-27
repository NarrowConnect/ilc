# Mundo piloto (3D isométrico)

Status em 17/12/2026: piloto pronto para o admin modelar.

O **Mundo é o jogo principal** da Nação Digital. Os mini jogos vão ficar dentro dos prédios e serão criados depois que o desenho do Mundo for aprovado.

## Como o 3D funciona

| Parte | Como é feita |
|---|---|
| Motor | **three.js** (WebGL): roda no navegador, no PWA (Android e iPhone) e no APK, sem instalar nada. Substitui o PixiJS previsto no roadmap, que é 2D e exigiria desenhar cada prédio à mão. |
| Visual 2.5D | A cena é 3D de verdade, filmada por uma câmera ortográfica no ângulo isométrico clássico (≈35°). Sem perspectiva, como um mapa isométrico, mas com giro de 90° e zoom sem perder qualidade. |
| Modelos | Feitos em código com formas simples (caixas, cilindros, cones, cúpulas, telhados), cores chapadas e sombreamento facetado: estilo cartoon flat, arte 100% original. Arquivo `apps/web/src/world/models.ts`. |
| Luz | Luz ambiente suave e um "sol" com sombra macia. O sol gira junto com a vista, então a iluminação fica sempre bonita. |
| Desempenho | O mapa é dividido em blocos de 8×8 lotes, e cada bloco vira uma única malha: o bairro inteiro sai em cerca de 25 chamadas de desenho. Só redesenha quando algo muda (economiza bateria). O 3D é um pacote separado (155 KB comprimido), baixado só quando o cidadão abre o Mundo. |
| Futuro | Se quiserem modelos feitos por artista (Blender → glTF), eles entram no lugar das formas em código sem mudar o resto. |

## Prédios característicos

O mapa é uma grade de **50×50 lotes** (eram 40×40 até 27/12/2026; a troca está no [doc 53](53_ETAPAS_DO_BAIRRO.md)). Cada elemento tem um tamanho em lotes e pode girar.

| Categoria | Elementos |
|---|---|
| Instituições | **Palácio do Governo** 3×3 (colunata, cúpula azul, bandeira; único) · **Congresso Nacional** 4×3 (cúpula do plenário, cuba e torres gêmeas; único) · **Ministério** 2×2 (frontão e pasta de processos no telhado → *Despacho de Processos*) · **Escola Nacional** 3×2 (telhado vermelho, torre do relógio e pátio → *Quiz da Constituição*) · **Museu Nacional** 3×2 (escadaria, colunas e emblema dourado → *Memória dos Emblemas*) · **Arquivo Nacional** 3×2 (cofre dourado e guarita → *Infiltrados*; único) · **Banco Central** 2×2 (frisos dourados e moeda do Democrata → *Mesa do Banco*; único) · **Tribunal (SRR)** 2×2 (cúpula e balança) · **Academia Nacional** 2×2 (torre da biblioteca e livros) · **Diário Oficial** 2×1 (bobina de papel) |
| Moradia | Casa 1×1 · Sobrado 1×1 · Edifício residencial 2×2 |
| Economia | Loja 1×1 (toldo listrado) · Escritório 1×1 (torre de vidro) · Mercado Nacional 2×2 · Fábrica 2×2 (telhado em serra e chaminé) |
| Praças e lazer | Praça Cívica 3×3 (fonte, canteiros, bancos e mastro) · Parque 2×2 · Quadra 2×1 · Fonte 1×1 |
| Ruas e lotes | Rua 1×1 (liga-se sozinha às vizinhas: retas, curvas, cruzamentos com faixa de pedestre) · Lote 1×1 (terreno do cidadão, com estacas e placa) · Poste 1×1 |
| Natureza | Árvore · Pinheiro · Lago 2×2 · Canteiro de flores |

O catálogo fica em `packages/shared/src/world.ts`, compartilhado entre servidor e app. Os dois aplicam as mesmas regras:

- tudo dentro do mapa;
- nada sobreposto;
- prédios únicos só uma vez;
- rotação de 0 a 3 quartos de volta.

## Interação: popup rápido e tela completa

O mapa ocupa a tela toda; só o header (translúcido, por cima do mapa) e o menu de baixo ficam visíveis. Os botões **+** e **−** dão zoom; também funcionam pinça e roda do mouse.

Toda ação acontece em dois níveis:

1. **Popup de ações básicas.** Tocar numa parte do mundo abre um popup preso a ela, que acompanha o mapa quando ele é arrastado ou girado.
   - **Prédio ou elemento:** Info e Jogar (mini jogo, "em breve"). Admin vê também Mover, Girar e Editar.
   - **Área livre (admin):** Construir.
   - **Prévia de construção:** Girar, Colocar ou Mover, e Cancelar. A prévia fica **verde** se cabe e **vermelha** se não cabe; nesse caso o popup diz o motivo e o Colocar fica desligado.
2. **Tela completa.** As opções do popup abrem uma tela cheia com abas, onde entram as funções maiores e as que vierem depois:
   - **Informações:** descrição, mini jogo do prédio, posição, tamanho, orientação.
   - **Editar (admin):** renomear (ex.: "Ministério da Economia"), mover, girar e remover (com confirmação).
   - **Construir (admin):** catálogo por categoria, com a foto de cada elemento (tirada do próprio modelo) e quantos já existem no bairro; prédio único já colocado fica apagado (doc 49, seção 3). Aberto a partir de um lote livre, o prédio escolhido já aparece em prévia naquele lote.

## Editor (só admins)

- **Martelo no header:** abre o catálogo Construir sem lote definido; depois é só tocar no mapa.
- **Pincel:** elementos de 1 lote (ruas, árvores, lotes, casas) entram direto a cada toque, para desenhar ruas rapidamente. O modo continua ativo para colocar vários seguidos; o **×** no header encerra.
- **Bairro inicial** (no fim do catálogo): carrega um bairro pronto, com 457 elementos:
  - centro cívico;
  - esplanada com 3 ministérios, academia, Diário Oficial, escola e museu;
  - área residencial;
  - área econômica;
  - parque com lago;
  - lotes livres;
  - ruas a cada 10 lotes;
  - bosque na borda.

  Com o mapa já ocupado, o app pede confirmação antes de substituir.

Cada colocação, mudança e remoção fica na **auditoria**, com quem fez e o antes e depois.

O cidadão comum vê o mesmo mapa e os mesmos popups, só sem as ações de admin.

## Terrenos dos cidadãos (CNP) no mapa

Cada cidadão recebe um terreno no CNP ao se cadastrar. O terreno nasce **reservado e sem lugar**, e o próprio cidadão escolhe onde ele fica no Mundo. Decisões do dono em 17/12/2026:

| Pergunta | Decisão |
|---|---|
| Como o terreno ganha lugar? | **O cidadão escolhe no mapa.** Há também o botão "Escolher por mim", que pega o lote livre mais perto do centro. Depois de escolhido, o dono pode mudar uma vez de graça (doc 53). |
| E quando os lotes livres acabam? | O terreno continua reservado e o cidadão vê "Aguardando lote". **O admin abre novos lotes** pelo editor (Construir → Ruas e lotes); a tela Construir mostra quantos estão esperando. A expansão automática fica para a Fase 5. |
| O que os outros veem? | Só dados públicos: CNP, finalidade e nível. O nome do dono só aparece se ele ligar **"Meu nome no terreno do Mundo"** no Perfil. Essa opção nasce desligada. |

**Como fica na tela**

- **Aviso.** Quem ainda não tem lote vê um aviso acima do menu, com dois botões:
  - **Escolher no mapa:** a câmera vai para os lotes livres, que ganham um piso e um marcador verdes. Tocar num lote verde abre o popup com **Escolher**.
  - **Escolher por mim.**
- **Marcas no mapa:**
  - **meu terreno:** piso e pino dourados;
  - **terreno de outro cidadão:** bandeirinha azul.
- **Botão de casa no header:** leva a câmera até o seu terreno.
- **Popup do terreno.** Mostra "Meu terreno", "Terreno de {nome}" ou "Terreno de cidadão", junto com o CNP e a posição. A tela Informações traz o registro, o titular, a finalidade ("A definir") e o nível ("Sem construção"). Construir no terreno chega com a economia produtiva (Fase 5).
- **Carteira → Patrimônio:** mostra o lote de cada terreno, ou "escolha o lote no Mundo".

**Regras garantidas (com teste):**

- **Um lote, um dono:** trava do mundo, linha do terreno com `FOR UPDATE` e índice único em `plots.world_object_id`. No teste, 6 pedidos simultâneos para 2 lotes livres resultam em 2 aceitos e 4 com `NO_FREE_LOTS`.
- **Só um lote (`kind = lote`) recebe terreno.** Escolher outra coisa dá `NOT_A_LOT`. Lote já ocupado dá `LOT_TAKEN`. Quem já tem terreno no mapa recebe `PLOT_ALREADY_PLACED`.
- **O admin não apaga terreno de ninguém.**
  - Remover um lote com dono dá `LOT_OWNED`; o banco também impede, com `ON DELETE RESTRICT`.
  - Substituir o bairro com terrenos no mapa dá `WORLD_HAS_OWNERS`.
  - **Mover** o lote é permitido, e o terreno vai junto.
- **Privacidade:** o nome do dono só aparece com a permissão dele, ou para ele mesmo.
- **Auditoria:** cada escolha fica na auditoria (`plot.placed`), com o CNP e a posição.

## API

| Método e rota | Quem | O que faz |
|---|---|---|
| `GET /api/v1/world` | cidadão | Tamanho do mapa, todos os elementos, terrenos no mapa (`plots`, com o nome do dono só com permissão), os terrenos do cidadão (`myPlots`), `freeLots` e, só para admin, `waitingPlots`. |
| `POST /api/v1/world/plots/claim` | cidadão | Põe o terreno reservado num lote livre (`{ objectId }`, ou vazio para o sistema escolher). |
| `POST /api/v1/admin/world/objects` | admin | Coloca `{ kind, x, y, rot, label? }`. Erros: `OVERLAP` (409), `OUT_OF_BOUNDS`, `UNIQUE_TAKEN`. |
| `PATCH /api/v1/admin/world/objects/:id` | admin | Move, gira ou renomeia. |
| `DELETE /api/v1/admin/world/objects/:id` | admin | Remove. Um lote com terreno de cidadão não pode ser removido (`LOT_OWNED`). |
| `POST /api/v1/admin/world/template` | admin | Carrega o bairro inicial (`{ "replace": true }` para substituir um mapa ocupado). |

As edições passam por uma trava no banco, então dois admins não conseguem ocupar o mesmo lote ao mesmo tempo.

## Telas

| Popup de um prédio | Popup de área livre | Prévia para colocar |
|---|---|---|
| ![Popup do prédio](assets/mundo/popup-predio.png) | ![Popup do lote](assets/mundo/popup-lote.png) | ![Confirmar](assets/mundo/popup-confirmar.png) |

| Tela Informações | Tela Editar | Tela Construir |
|---|---|---|
| ![Info](assets/mundo/tela-info.png) | ![Editar](assets/mundo/tela-editar.png) | ![Construir](assets/mundo/tela-construir.png) |

| Aviso do terreno | Escolher no mapa | Popup do lote livre |
|---|---|---|
| ![Aviso](assets/mundo/terreno-aviso.png) | ![Escolher](assets/mundo/terreno-escolher.png) | ![Lote livre](assets/mundo/terreno-lote-livre.png) |

| Meu terreno (popup) | Meu terreno (tela) | Terreno de outro cidadão |
|---|---|---|
| ![Meu terreno](assets/mundo/terreno-meu.png) | ![Info](assets/mundo/terreno-info.png) | ![Outro](assets/mundo/terreno-outro.png) |

| Ilha inteira | Esplanada (close) | Visão padrão (versão anterior) |
|---|---|---|
| ![Ilha](assets/mundo/ilha.png) | ![Esplanada](assets/mundo/esplanada.png) | ![Visão](assets/mundo/overview.png) |

## Testes

- Regras de posicionamento e validade do bairro inicial: `packages/shared/src/world.test.ts`.
- API: `apps/api/src/v1.integration.test.ts`. Cobre:
  - cidadão vê o mapa e não edita;
  - admin coloca, gira e remove;
  - sobreposição, limites e tipo inválido;
  - rotação que causaria sobreposição;
  - modelo inicial com e sem confirmação;
  - escolha do terreno pela rota, lote com dono protegido.
- Terrenos no mapa: `packages/core/src/land.integration.test.ts`. Cobre:
  - escolha;
  - lote ocupado e lote que não é lote;
  - "escolher por mim";
  - concorrência;
  - privacidade do nome;
  - proteções do admin;
  - mover levando o terreno junto.

## Próximos passos

1. ~~Aprovação visual do piloto~~ (aprovado em 17/12/2026).
2. ~~Lotes ↔ terrenos (CNP)~~ (pronto).
3. **Mini jogos** nos prédios, usando o motor de recompensas da Fase 2.
4. **Login com Google no APK** (combinado para depois do Mundo).
