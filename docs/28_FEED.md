# 28 — Feed dos cidadãos (Fase 3, 1ª fatia)

Entrega de 2026-12-20. Decisão do dono: o Início vira um "Instagram do governo" e os **cidadãos podem postar**.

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

- **Início** = "Para você hoje" + saldo e atalho + comunicados oficiais (só se houver, no máximo 2) + Feed (`screens/Feed.tsx`).
- **Cidadão** passou a abrir com o painel "Hoje" (saldo, renda e meta da semana, `DailyPanel.tsx`) e ganhou, para admin, "Moderação do Feed" (com contador em "Para você hoje").
- Capturas em `docs/assets/feed/`.

## 3. Técnico

- Migration `0029_feed`: `feed_posts`, `feed_likes`, `feed_comments`, `feed_reports`.
- `packages/core/src/feed.ts` (+ teste de integração, 8 casos); rotas em `apps/api/src/routes/feed.ts` (`/feed`, `/feed/posts*`, `/feed/report`, `/media/feed/:id`, `/admin/feed/reports*`).
- Settings (todos `ilustrativo`): `feed.max_posts_per_day` 5, `feed.max_comments_per_day` 30, `feed.reports_to_hide` 3.
- A imagem é servida por `/api/v1/media/feed/:id` (URL pública do R2, ou assinada de 5 min).

## 4. Pendente

Stories de 24 h; publicações oficiais por ministério no mesmo fluxo (hoje os comunicados ficam num bloco à parte); seguir pessoas e perfil público com os posts do autor (`GET /feed?author=` já existe); filtro automático de conteúdo; notificações (curtida, comentário) e push; denúncia por imagem com revisão visual mais rica.
