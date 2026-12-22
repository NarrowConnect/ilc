# 28 — Feed dos cidadãos (Fase 3, 1ª a 3ª fatias)

Entrega de 2026-12-20. Decisão do dono: o Início vira um "Instagram do governo" e os **cidadãos podem postar**.

> **Medalha no Feed:** uma publicação pode mostrar uma conquista (coluna `medal`), criada só por `POST /medals/share`. Veja o [doc 34, seção 9](34_PLANO_FIDELIZACAO.md).

## 1. O que existe

- **Publicar:** texto de até 500 caracteres e uma imagem opcional (WebP, sem EXIF, até 1600 px, no R2). Exige cadastro completo. Limite diário (`feed.max_posts_per_day`).
- **Curtir** (alterna) e **comentar** (até 300 caracteres; `feed.max_comments_per_day`). Comentários podem ser apagados pelo autor.
- **Paginação por cursor** (`createdAt|id`), mais novos primeiro. O autor apaga a própria publicação (o conteúdo nunca é excluído do banco: só muda o status).
- **Denunciar** publicação ou comentário (uma denúncia por pessoa e alvo; não se denuncia o próprio conteúdo).
- **Ocultação preventiva:** com `feed.reports_to_hide` denúncias abertas de pessoas diferentes, a publicação some do feed dos outros até a decisão (o autor ainda a vê).
- **Moderação** (`/moderacao`, admin): um item por alvo com todas as denúncias. Decisão **fundamentada** (mín. 5 caracteres):
  - **procedente:** remove o conteúdo e, se o admin escolher um tipo do catálogo SARC, **abre caso contra o autor** (defesa, 3 advertências e recurso seguem o doc 24);
  - **improcedente:** arquiva e o conteúdo volta ao feed.
  - Quem denunciou ou é autor do conteúdo não decide. A decisão vai para a auditoria.
- **Regra da Fase 3:** curtidas e popularidade **não** alteram ILC, PMC, XP nem Đ. Postar **não** conta como atividade da renda complementar.

## 2. Telas

**Layout (estilo rede social):** cada publicação tem cabeçalho com avatar redondo (inicial quando não há foto), imagem em largura total (4:5), curtir com **duplo toque**, contagem de curtidas, legenda com o apelido e "Ver todos os comentários". Publicação só de texto usa fonte maior. O "Para você hoje" virou uma **faixa horizontal de círculos** no topo (como stories), um por pendência.

- **Início** = "Para você hoje" + comunicados oficiais (só se houver, no máximo 2) + Feed (`screens/Feed.tsx`).
- **Cidadão** passou a abrir com o painel "Hoje" (saldo, renda e meta da semana, `DailyPanel.tsx`) e ganhou, para admin, "Moderação do Feed" (com contador em "Para você hoje").
- Capturas em `docs/assets/feed/`.

## 3. Técnico

- Migration `0029_feed`: `feed_posts`, `feed_likes`, `feed_comments`, `feed_reports`.
- `packages/core/src/feed.ts` (+ teste de integração, 8 casos); rotas em `apps/api/src/routes/feed.ts` (`/feed`, `/feed/posts*`, `/feed/report`, `/media/feed/:id`, `/admin/feed/reports*`).
- Settings (todos `ilustrativo`): `feed.max_posts_per_day` 5, `feed.max_comments_per_day` 30, `feed.reports_to_hide` 3.
- A imagem é servida por `/api/v1/media/feed/:id` (URL pública do R2, ou assinada de 5 min).

## 4. 2ª fatia (2026-12-20)

- **Stories de 24 h:** texto (até 150 caracteres) e/ou imagem; faixa no topo do Feed (o seu primeiro, com "+"); visualizador com Anterior/Próximo; o autor apaga; qualquer um denuncia (o story entra na mesma fila de moderação). Expira por `feed.story_hours`; limite diário `feed.max_stories_per_day`. A linha não é apagada ao expirar.
- **Publicações oficiais por ministério:** o admin publica em `/moderacao` ("Publicar como ministério"); o post entra no mesmo Feed com o selo **Oficial · ministério**, não conta no limite diário e fica na auditoria (`feed.official_post`). Os comunicados antigos (Diário Oficial) continuam no bloco acima do Feed (até 2).
- **Perfil público** (`/c/<id>`): apelido, número de cidadão, desde quando é cidadão, quantidade de publicações e as publicações da pessoa. Nada além disso (campos novos nascem privados). Toque no nome ou avatar de um post abre o perfil.
- **Avisos (sino do Início):** curtida (uma por pessoa e post) e comentário nas suas publicações, com contador; abrir marca como lido. Não há push ainda (precisa de canal nativo).
- **Filtro automático:** `feed.blocked_words` (lista editável em Configuração, vazia = desligado). Compara palavra inteira, sem acento e sem diferença de maiúsculas, em publicações, comentários e stories; erro `CONTENT_BLOCKED`.
- Migration `0030_feed_stories_oficial` (`feed_stories`, `feed_notifications`, coluna `ministry`). Testes: 13 casos em `feed.integration.test.ts`.

## 5. 3ª fatia: criar e ver mídia como no Instagram (2026-12-20)

Pedido do dono: publicar e pré-visualizar posts e stories muito próximos do Instagram, imagens sem corte nas proporções 4:3, 1:1 ou 16:9 (stories em 16:9) e, no lugar do bloco de digitar, um **+** que abre popover/modal.

- **Botão +** no topo do Início abre um **popover** com "Publicação" e "Story". O círculo "Seu story" também abre a criação de story (ou o seu story, se já houver).
- **Criar em tela cheia** (`Composer.tsx`): cabeçalho com X e **Compartilhar**; moldura de pré-visualização igual à do Feed (com avatar e apelido no post); "Escolher foto"/"Trocar foto"; legenda com contador. Foto é opcional (post só de texto ou story só de texto continuam valendo); com foto a **legenda é opcional**.
- **Proporção:** post escolhe **1:1, 4:3 ou 16:9** (a moldura mais próxima da foto vem sugerida); story é sempre **16:9**. A escolha é gravada (`feed_posts.aspect`, `feed_stories.aspect`; migration 0031).
- **Sem corte:** a imagem é encaixada inteira (`contain`) na moldura e o espaço que sobra é preenchido com ela mesma desfocada (`ui/Media.tsx`, `Framed`). O servidor só reduz (até 1600 px) e converte para WebP, sem recortar.
- **Visualizador de stories** em tela cheia: barras de progresso, avanço automático (5 s), toque na lateral esquerda/direita para voltar/avançar, apagar/adicionar (seu) ou denunciar (de outros).
- Se o envio da foto falhar, a publicação/story é desfeita no servidor para você tentar de novo (nada de item vazio). Item sem legenda e sem foto nunca aparece.
- Capturas: `docs/assets/feed/ig-*.png`.

## 6. Seguir pessoas (2026-12-22)

- **Seguir** fica no perfil público (`/c/<id>`), que mostra publicações, seguidores e seguindo. Só os números são públicos: a lista de quem segue quem não aparece.
- O Início tem as abas **Para todos** e **Seguindo**. Seguindo mostra as publicações de quem você segue e as suas. Post oficial de ministério fica só em Para todos.
- Novo seguidor gera um aviso no sino, uma vez por pessoa, mesmo que ela deixe de seguir e volte. Tocar num aviso abre o perfil de quem o gerou.
- Seguidores não mexem em ILC, PMC, XP nem Đ.
- `PUT` e `DELETE /feed/follow/:id`, `GET /feed?following=1`. Tabela `feed_follows` (migration 0033).
- Capturas: `docs/assets/feed/seguir-*.png`.

## 7. Visual limpo, câmera, textos e menções (2026-12-22)

Pedido do dono: Feed mais limpo e mais parecido com o Instagram, janelas melhores, foto pela câmera além da galeria, edição com textos e menção a quem a pessoa segue ou a quem ela sabe o @.

![Feed, editor, menções, comentários, avisos e story](assets/feed/feed-limpo-editor-mencoes.png)

- **Início:** stories no topo; uma linha só com o próximo passo e o plano do dia; publicações sem caixas. Tocar nas bolinhas abre "Para você hoje", com pendências e comunicados.
- **Publicação:** curtidas e comentários ao lado dos ícones, tempo curto ("5 min") e um menu **⋮** com Ver perfil, Apagar ou Denunciar.
- **Janelas (`Sheet`, no app todo):** puxar a alça para baixo fecha; `title` cria o cabeçalho; `tall` usa quase toda a altura e prende o campo embaixo. Em tela grande, a janela fica no centro.
- **Comentários:** foto de quem comentou, link para o perfil e **Responder**, que já escreve o @.
- **Criar:** **Câmera** ou **Galeria**. Foto acima de 1,5 MB é reduzida no aparelho antes de enviar, porque a da câmera costuma passar do limite de 8 MB.
- **Textos na imagem:** até 6, com 6 cores, 3 tamanhos e fundo. Arrastar move, tocar edita. Story pode ser só texto.
- **Menções (@):** valem na legenda, no comentário e no texto da imagem. Ao digitar, aparecem as pessoas que você segue; as outras só aparecem com o apelido completo, para a busca não virar uma lista de todos os cidadãos. A pessoa citada recebe um aviso, e o @ abre o perfil. Até 10 por item.
- **Stories:** segurar pausa; ao terminar, abre o da próxima pessoa.

**Por que o texto não é queimado na foto:** ele fica guardado como dado (`overlays`). Assim passa pelo filtro de termos, a moderação lê e a menção continua clicável.

| Parte     | Onde                                                                                                  |
| --------- | ----------------------------------------------------------------------------------------------------- |
| Regras    | `packages/shared/src/feed.ts`: `overlaySchema`, `mentionCandidates`, `splitMentions`                  |
| Domínio   | `packages/core/src/feed.ts`: `mentionPeople` e as menções de publicação, comentário e story           |
| API       | `GET /feed/people?q=`; `overlays` em `POST /feed/posts` e `/feed/stories`                             |
| Telas     | `screens/Composer.tsx`, `ui/Mention.tsx`, `ui/Overlays.tsx`, `ui/feed.css`, `photo.ts`                |
| Migration | `0040_feed_mencoes_textos.sql`                                                                        |

**No APK:** a câmera precisa de um **APK novo**, porque o Android 11 ou mais recente exige a declaração feita no `AndroidManifest.xml`. No APK antigo, "Câmera" abre a galeria. No navegador do celular já funciona.

## 8. Pendente

Push nativo/WhatsApp para os avisos; recorte opcional (zoom/arrastar) antes de publicar; carrossel de várias fotos; revisão visual de imagens denunciadas (pré-visualização borrada); lista inicial de termos do filtro (o dono define).
