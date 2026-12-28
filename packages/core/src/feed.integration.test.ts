import {
  auditLog,
  createDb,
  feedPosts,
  settings,
  prepareTestDatabase,
  profiles,
  seedDefaults,
  townWorks,
  users,
} from '@nd/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  addComment,
  createOfficialPost,
  createStory,
  editPost,
  likeStory,
  storyViewers,
  viewStory,
  voteStory,
  feedNotificationCount,
  listFeedNotifications,
  listStories,
  mentionPeople,
  markFeedNotificationsRead,
  publicProfile,
  publishCitySummary,
  publishGovPost,
  removeGovPost,
  setFollow,
  removeOwnStory,
  setStoryImage,
  bootstrapState,
  civicScore,
  createPost,
  decideReports,
  listComments,
  listFeed,
  moderationQueue,
  removeOwnPost,
  reportContent,
  setPostImage,
  toggleLike,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!baseUrl)('Feed dos cidadãos (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'feed');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
    let n = 0;
    for (const name of ['ana', 'bia', 'caio', 'dora', 'eli']) {
      const [u] = await db
        .insert(users)
        .values({ email: `${name}@feed.dev`, roles: name === 'eli' ? ['admin'] : [] })
        .returning();
      await db.insert(profiles).values({
        userId: u!.id,
        citizenNo: `DG-F${++n}`,
        name: name,
        nickname: name,
        trajectory: 'cidadao',
        privacy: {},
      });
      ids[name] = u!.id;
    }
  });
  afterAll(() => pool.end());

  it('publica, valida o texto e respeita o limite diário', async () => {
    await expect(createPost(db, ids.ana!, '   ')).rejects.toMatchObject({ code: 'TEXT_REQUIRED' });
    await expect(createPost(db, ids.ana!, 'x'.repeat(501))).rejects.toMatchObject({ code: 'TEXT_TOO_LONG' });
    for (let i = 0; i < 5; i++) await createPost(db, ids.ana!, `Olá, nação ${i}`);
    await expect(createPost(db, ids.ana!, 'sexta')).rejects.toMatchObject({ code: 'POST_LIMIT' });
  });

  it('quem não concluiu o cadastro não publica nem comenta', async () => {
    const [u] = await db.insert(users).values({ email: 'semperfil@feed.dev' }).returning();
    await expect(createPost(db, u!.id, 'oi')).rejects.toMatchObject({ code: 'PROFILE_REQUIRED' });
    const [post] = (await listFeed(db, ids.bia!)).items;
    await expect(addComment(db, u!.id, post!.id, 'oi')).rejects.toMatchObject({ code: 'PROFILE_REQUIRED' });
  });

  it('feed pagina por cursor, em ordem inversa e sem repetir', async () => {
    const p1 = await listFeed(db, ids.bia!, { limit: 3 });
    expect(p1.items).toHaveLength(3);
    expect(p1.nextCursor).not.toBeNull();
    const p2 = await listFeed(db, ids.bia!, { limit: 3, cursor: p1.nextCursor! });
    expect(p2.items).toHaveLength(2);
    expect(p2.nextCursor).toBeNull();
    const all = [...p1.items, ...p2.items].map((i) => i.id);
    expect(new Set(all).size).toBe(5);
    expect(p1.items[0]!.author.nickname).toBe('ana');
  });

  it('curtida alterna e não mexe em pontuação', async () => {
    const [post] = (await listFeed(db, ids.bia!)).items;
    const before = await civicScore(db, ids.ana!);
    expect(await toggleLike(db, ids.bia!, post!.id)).toEqual({ liked: true, likes: 1 });
    expect(await toggleLike(db, ids.caio!, post!.id)).toEqual({ liked: true, likes: 2 });
    expect((await listFeed(db, ids.bia!)).items[0]).toMatchObject({ likes: 2, likedByMe: true });
    expect(await toggleLike(db, ids.bia!, post!.id)).toEqual({ liked: false, likes: 1 });
    expect(await civicScore(db, ids.ana!)).toEqual(before);
  });

  it('comenta, lista e conta; só o autor anexa imagem, uma vez', async () => {
    const [post] = (await listFeed(db, ids.bia!)).items;
    await addComment(db, ids.bia!, post!.id, 'Boa!');
    expect((await listComments(db, ids.caio!, post!.id)).map((c) => c.body)).toEqual(['Boa!']);
    expect((await listFeed(db, ids.bia!)).items[0]!.comments).toBe(1);
    await expect(setPostImage(db, ids.bia!, post!.id, 'k')).rejects.toMatchObject({ status: 404 });
    await setPostImage(db, ids.ana!, post!.id, 'feed/a.webp');
    await expect(setPostImage(db, ids.ana!, post!.id, 'feed/b.webp')).rejects.toMatchObject({
      code: 'IMAGE_EXISTS',
    });
    expect((await listFeed(db, ids.bia!)).items[0]!.hasImage).toBe(true);
  });

  it('denúncia: não denuncia o próprio nem duas vezes; 3 pessoas ocultam o post, menos do autor', async () => {
    const bad = await createPost(db, ids.bia!, 'Conteúdo ofensivo de teste');
    await expect(
      reportContent(db, ids.bia!, { targetType: 'post', targetId: bad.id, reason: 'x' }),
    ).rejects.toMatchObject({ code: 'SELF_REPORT' });
    await reportContent(db, ids.ana!, { targetType: 'post', targetId: bad.id, reason: 'Ofensivo' });
    await expect(
      reportContent(db, ids.ana!, { targetType: 'post', targetId: bad.id, reason: 'Ofensivo' }),
    ).rejects.toMatchObject({ code: 'ALREADY_REPORTED' });
    expect((await listFeed(db, ids.caio!)).items.some((i) => i.id === bad.id)).toBe(true);
    await reportContent(db, ids.caio!, { targetType: 'post', targetId: bad.id, reason: 'Ofensivo' });
    await reportContent(db, ids.dora!, { targetType: 'post', targetId: bad.id, reason: 'Ofensivo' });
    expect((await listFeed(db, ids.caio!)).items.some((i) => i.id === bad.id)).toBe(false);
    expect((await listFeed(db, ids.bia!)).items.some((i) => i.id === bad.id)).toBe(true);
    const q = await moderationQueue(db);
    expect(q).toHaveLength(1);
    expect(q[0]!.reports).toHaveLength(3);
  });

  it('moderação: quem denunciou não decide; improcedente devolve ao feed; procedente remove e abre caso no SARC', async () => {
    const [q] = await moderationQueue(db);
    await db
      .update(users)
      .set({ roles: ['admin'] })
      .where(eq(users.id, ids.dora!));
    await expect(
      decideReports(db, ids.dora!, {
        targetType: 'post',
        targetId: q!.targetId,
        decision: 'improcedente',
        note: 'Sem problema algum',
      }),
    ).rejects.toMatchObject({ code: 'CONFLICT_OF_INTEREST' });
    await expect(
      decideReports(db, ids.eli!, {
        targetType: 'post',
        targetId: q!.targetId,
        decision: 'improcedente',
        note: '',
      }),
    ).rejects.toMatchObject({ code: 'TEXT_REQUIRED' });

    await decideReports(db, ids.eli!, {
      targetType: 'post',
      targetId: q!.targetId,
      decision: 'improcedente',
      note: 'Dentro das regras',
    });
    expect((await listFeed(db, ids.caio!)).items.some((i) => i.id === q!.targetId)).toBe(true);
    expect(await moderationQueue(db)).toHaveLength(0);

    const bad = await createPost(db, ids.caio!, 'Ofensa grave de teste');
    await reportContent(db, ids.ana!, { targetType: 'post', targetId: bad.id, reason: 'Ofensa' });
    const out = await decideReports(db, ids.eli!, {
      targetType: 'post',
      targetId: bad.id,
      decision: 'procedente',
      note: 'Viola as regras de convivência',
      infractionTypeId: 'norma_administrativa',
    });
    expect(out.caseId).toBeTruthy();
    expect((await listFeed(db, ids.ana!)).items.some((i) => i.id === bad.id)).toBe(false);
    const [row] = await db.select().from(feedPosts).where(eq(feedPosts.id, bad.id));
    expect(row).toMatchObject({ status: 'removido', removedReason: 'Viola as regras de convivência' });
    await expect(toggleLike(db, ids.ana!, bad.id)).rejects.toMatchObject({ status: 404 });
  });

  it('o autor retira o próprio post', async () => {
    const p = await createPost(db, ids.eli!, 'Vou apagar');
    await removeOwnPost(db, ids.eli!, p.id);
    expect((await listFeed(db, ids.ana!)).items.some((i) => i.id === p.id)).toBe(false);
    await expect(removeOwnPost(db, ids.ana!, p.id)).rejects.toMatchObject({ status: 404 });
  });

  it('filtro automático: palavra inteira, sem acento e sem diferença de maiúsculas', async () => {
    await db
      .insert(settings)
      .values({ key: 'feed.blocked_words', value: ['golpe', 'ação ilegal'], status: 'ilustrativo' })
      .onConflictDoUpdate({ target: settings.key, set: { value: ['golpe', 'ação ilegal'] } });
    await expect(createPost(db, ids.dora!, 'Isso é um GOLPE!')).rejects.toMatchObject({
      code: 'CONTENT_BLOCKED',
    });
    await expect(createPost(db, ids.dora!, 'Uma acao ilegal aqui')).rejects.toMatchObject({
      code: 'CONTENT_BLOCKED',
    });
    await createPost(db, ids.dora!, 'Golpeado pela chuva, mas bem'); // não é a palavra inteira
    const [post] = (await listFeed(db, ids.bia!)).items;
    await expect(addComment(db, ids.bia!, post!.id, 'golpe')).rejects.toMatchObject({
      code: 'CONTENT_BLOCKED',
    });
    await db.update(settings).set({ value: [] }).where(eq(settings.key, 'feed.blocked_words'));
  });

  it('publicação oficial de ministério leva o nome do ministério', async () => {
    await expect(createOfficialPost(db, ids.eli!, 'nao-existe', 'x')).rejects.toMatchObject({ status: 404 });
    await createOfficialPost(db, ids.eli!, 'educacao', 'Novo relatório da Educação publicado.');
    const [post] = (await listFeed(db, ids.bia!)).items;
    expect(post!.ministry).toBeTruthy();
    expect(post!.body).toContain('relatório');
  });

  it('stories duram 24 h, agrupam por autor e podem ser retirados e denunciados', async () => {
    const t0 = new Date();
    const a = await createStory(db, ids.ana!, 'Bom dia, nação!', t0);
    await createStory(db, ids.ana!, 'Segundo story', t0);
    const b = await createStory(db, ids.bia!, 'Story da Bia', t0);
    await setStoryImage(db, ids.bia!, b.id, 'feed/s.webp');
    const groups = await listStories(db, ids.bia!, t0);
    expect(groups.map((g) => g.nickname)).toEqual(['bia', 'ana']); // o próprio primeiro
    expect(groups[1]!.items).toHaveLength(2);
    expect(groups[0]!.items[0]!.hasImage).toBe(true);
    expect(await listStories(db, ids.bia!, new Date(t0.getTime() + 25 * 3_600_000))).toEqual([]);
    await removeOwnStory(db, ids.ana!, a.id);
    expect((await listStories(db, ids.bia!, t0)).find((g) => g.nickname === 'ana')!.items).toHaveLength(1);
    await reportContent(db, ids.caio!, { targetType: 'story', targetId: b.id, reason: 'Story impróprio' });
    const q = await moderationQueue(db);
    expect(q.find((i) => i.targetType === 'story')).toBeTruthy();
    await decideReports(db, ids.eli!, {
      targetType: 'story',
      targetId: b.id,
      decision: 'procedente',
      note: 'Removido pela moderação',
    });
    expect((await listStories(db, ids.ana!, t0)).some((g) => g.nickname === 'bia')).toBe(false);
  });

  it('notificações: curtida (uma por pessoa) e comentário avisam o autor; ler zera o contador', async () => {
    const p = await createPost(db, ids.eli!, 'Post para notificar');
    await toggleLike(db, ids.ana!, p.id);
    await toggleLike(db, ids.ana!, p.id); // descurtir
    await toggleLike(db, ids.ana!, p.id); // curtir de novo: não duplica o aviso
    await addComment(db, ids.bia!, p.id, 'Ótimo!');
    await toggleLike(db, ids.eli!, p.id); // o próprio autor não se avisa
    expect(await feedNotificationCount(db, ids.eli!)).toBe(2);
    const list = await listFeedNotifications(db, ids.eli!);
    expect(list.map((n) => n.kind).sort()).toEqual(['comentario', 'curtida']);
    await markFeedNotificationsRead(db, ids.eli!);
    expect(await feedNotificationCount(db, ids.eli!)).toBe(0);
  });

  it('perfil público mostra apelido e quantidade de publicações', async () => {
    const r = await publicProfile(db, ids.ana!, ids.ana!);
    expect(r).toMatchObject({ nickname: 'ana', citizenNo: 'DG-F1' });
    expect(r.posts).toBeGreaterThanOrEqual(5);
    expect(r.hasAvatar).toBe(false);
    // Foto que veio da conta Google também conta, como no Feed.
    await db.update(users).set({ googlePicture: 'https://foto.exemplo/a.png' }).where(eq(users.id, ids.ana!));
    expect((await publicProfile(db, ids.caio!, ids.ana!)).hasAvatar).toBe(true);
    await db.update(users).set({ googlePicture: null }).where(eq(users.id, ids.ana!));
    await expect(publicProfile(db, ids.ana!, '00000000-0000-4000-8000-000000000000')).rejects.toMatchObject({
      status: 404,
    });
  });

  it('mídia: proporção por publicação, legenda opcional com foto e post vazio some', async () => {
    await expect(createPost(db, ids.caio!, 'x', new Date(), '3:2' as never)).rejects.toMatchObject({
      code: 'BAD_ASPECT',
    });
    const a = await createPost(db, ids.caio!, '', new Date(), '16:9', true);
    // ainda sem a foto: não aparece
    expect((await listFeed(db, ids.ana!)).items.some((i) => i.id === a.id)).toBe(false);
    await setPostImage(db, ids.caio!, a.id, 'feed/c.webp');
    const item = (await listFeed(db, ids.ana!)).items.find((i) => i.id === a.id);
    expect(item).toMatchObject({ aspect: '16:9', hasImage: true, body: '' });
    await expect(createPost(db, ids.caio!, '  ', new Date(), '1:1', false)).rejects.toMatchObject({
      code: 'TEXT_REQUIRED',
    });
  });

  it('seguir: aba Seguindo, contadores e aviso uma vez só; não segue a si mesmo', async () => {
    const p = await createPost(db, ids.dora!, 'Publicação da Dora');
    const tab = async () => (await listFeed(db, ids.eli!, { following: true })).items;
    expect((await tab()).some((i) => i.id === p.id)).toBe(false);
    const unread = await feedNotificationCount(db, ids.dora!);
    await setFollow(db, ids.eli!, ids.dora!, true);
    await setFollow(db, ids.eli!, ids.dora!, true);
    expect((await tab()).some((i) => i.id === p.id)).toBe(true);
    expect((await tab()).every((i) => ['dora', 'eli'].includes(i.author.nickname) && !i.ministry)).toBe(true);
    expect(await publicProfile(db, ids.eli!, ids.dora!)).toMatchObject({ followers: 1, followedByMe: true });
    expect(await publicProfile(db, ids.eli!, ids.eli!)).toMatchObject({ following: 1, me: true });
    await setFollow(db, ids.eli!, ids.dora!, false);
    await setFollow(db, ids.eli!, ids.dora!, true);
    expect(await feedNotificationCount(db, ids.dora!)).toBe(unread + 1);
    expect((await listFeedNotifications(db, ids.dora!))[0]).toMatchObject({ kind: 'seguidor', actor: 'eli' });
    await setFollow(db, ids.eli!, ids.dora!, false);
    expect((await tab()).some((i) => i.id === p.id)).toBe(false);
    await expect(setFollow(db, ids.eli!, ids.eli!, true)).rejects.toMatchObject({ code: 'SELF_FOLLOW' });
  });

  it('menções: resolve o apelido, avisa uma vez e some com o conteúdo', async () => {
    const [gil, gilberto] = await Promise.all(
      ['Gil', 'Gil Braga'].map(async (nickname, i) => {
        const [u] = await db
          .insert(users)
          .values({ email: `gil${i}@feed.dev`, roles: [] })
          .returning();
        await db.insert(profiles).values({
          userId: u!.id,
          citizenNo: `DG-G${i}`,
          name: nickname,
          nickname,
          trajectory: 'cidadao',
          privacy: {},
        });
        return u!.id;
      }),
    );
    const post = await createPost(db, gil!, 'Oi @gil braga e @GIL BRAGA, viu @ninguem? @gil', new Date());
    const item = (await listFeed(db, gil!, { authorId: gil! })).items[0]!;
    expect(item.mentions).toEqual([
      { userId: gilberto, name: 'gil braga' },
      { userId: gilberto, name: 'GIL BRAGA' },
      { userId: gil, name: 'gil' },
    ]);
    // Uma vez só, e quem escreveu não se avisa.
    expect((await listFeedNotifications(db, gilberto!)).map((n) => n.kind)).toEqual(['mencao']);
    expect(await feedNotificationCount(db, gil!)).toBe(0);
    // Comentário citando o autor da publicação: vale o aviso de comentário, sem repetir.
    await addComment(db, gilberto!, post.id, 'Valeu @gil');
    expect((await listFeedNotifications(db, gil!)).map((n) => n.kind)).toEqual(['comentario']);
    expect((await listComments(db, gil!, post.id))[0]).toMatchObject({
      author: { userId: gilberto, hasAvatar: false },
      mentions: [{ userId: gil, name: 'gil' }],
    });
    await removeOwnPost(db, gil!, post.id);
    expect(await feedNotificationCount(db, gilberto!)).toBe(0);
    expect(await listFeedNotifications(db, gilberto!)).toEqual([]);

    // Sugestões: quem a pessoa segue pelo começo; os outros, só pelo apelido exato.
    expect(await mentionPeople(db, gil!, 'gil b')).toEqual([]);
    expect((await mentionPeople(db, gil!, 'gil braga')).map((p) => p.userId)).toEqual([gilberto]);
    await setFollow(db, gil!, gilberto!, true);
    expect((await mentionPeople(db, gil!, ''))[0]).toMatchObject({ nickname: 'Gil Braga', followed: true });
    expect(await mentionPeople(db, gil!, 'gil b')).toHaveLength(1);
    expect(await mentionPeople(db, gil!, '%')).toEqual([]);
  });

  it('textos por cima da mídia: passam pelo filtro, citam pessoas e chegam à moderação', async () => {
    const ov = (text: string) => ({
      text,
      x: 0.5,
      y: 0.5,
      size: 'm' as const,
      color: 'branco' as const,
      box: false,
    });
    await db
      .update(settings)
      .set({ value: ['proibido'] })
      .where(eq(settings.key, 'feed.blocked_words'));
    await expect(createStory(db, ids.dora!, '', new Date(), [ov('termo Proibído')])).rejects.toMatchObject({
      code: 'CONTENT_BLOCKED',
    });
    await db.update(settings).set({ value: [] }).where(eq(settings.key, 'feed.blocked_words'));
    const before = await feedNotificationCount(db, ids.ana!);
    const st = await createStory(db, ids.dora!, '', new Date(), [ov('com @ana')]);
    const mine = (await listStories(db, ids.ana!)).find((g) => g.userId === ids.dora!)!;
    expect(mine.items.find((i) => i.id === st.id)).toMatchObject({
      overlays: [{ text: 'com @ana' }],
      mentions: [{ userId: ids.ana, name: 'ana' }],
    });
    expect(await feedNotificationCount(db, ids.ana!)).toBe(before + 1);
    await reportContent(db, ids.bia!, { targetType: 'story', targetId: st.id, reason: 'motivo do teste' });
    expect((await moderationQueue(db)).find((q) => q.targetId === st.id)!.content.body).toBe('com @ana');
    await removeOwnStory(db, ids.dora!, st.id);
    expect(await feedNotificationCount(db, ids.ana!)).toBe(before);
    // Sem foto, a publicação não guarda texto de imagem.
    const p = await createPost(db, ids.dora!, 'só texto', new Date(), '1:1', false, { overlays: [ov('x')] });
    expect((await listFeed(db, ids.dora!)).items.find((i) => i.id === p.id)!.overlays).toEqual([]);
  });

  it('editar a legenda: só o autor, com filtro, auditoria e sem mexer no que está em análise', async () => {
    const t = new Date(Date.now() + 5 * 86_400_000);
    const { id } = await createPost(db, ids.bia!, 'antes', t);
    await expect(editPost(db, ids.ana!, id, 'invasão')).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(editPost(db, ids.bia!, id, '  ')).rejects.toMatchObject({ code: 'TEXT_REQUIRED' });
    const before = await feedNotificationCount(db, ids.ana!);
    expect(await editPost(db, ids.bia!, id, 'depois, @ana')).toMatchObject({ edited: true });
    expect(await editPost(db, ids.bia!, id, 'de novo, @ana')).toMatchObject({ body: 'de novo, @ana' });
    expect(await feedNotificationCount(db, ids.ana!)).toBe(before + 1); // só na primeira citação
    expect((await listFeed(db, ids.ana!)).items.find((p) => p.id === id)).toMatchObject({
      body: 'de novo, @ana',
      edited: true,
    });
    const log = await db.select().from(auditLog).where(eq(auditLog.entityId, id));
    expect(log.map((l) => l.oldData)).toContainEqual({ body: 'antes' });
    await reportContent(db, ids.caio!, { targetType: 'post', targetId: id, reason: 'motivo do teste' });
    await expect(editPost(db, ids.bia!, id, 'esconder')).rejects.toMatchObject({ code: 'UNDER_REVIEW' });
  });

  it('story: visto por, curtida e enquete, com voto único e resultado só para quem votou', async () => {
    const t = new Date(Date.now() + 6 * 86_400_000);
    const poll = {
      question: 'Praça ou escola?',
      options: ['Praça', 'Escola'] as [string, string],
      x: 0.5,
      y: 0.6,
    };
    const { id } = await createStory(db, ids.ana!, '', t, [], { bg: 'mata', poll });
    const see = async (who: string) => {
      const g = (await listStories(db, ids[who]!, t)).find((x) => x.userId === ids.ana)!;
      return { g, s: g.items.find((x) => x.id === id)! };
    };
    expect((await see('bia')).g.seen).toBe(false);
    expect((await see('bia')).s).toMatchObject({
      aspect: '9:16',
      bg: 'mata',
      seen: false,
      views: null,
      poll: { myVote: null, votes: null },
    });
    await viewStory(db, ids.bia!, id, t);
    await viewStory(db, ids.bia!, id, t);
    await viewStory(db, ids.ana!, id, t); // o autor não conta
    expect((await see('bia')).g.seen).toBe(true);
    expect((await see('ana')).s).toMatchObject({ views: 1, poll: { votes: [0, 0] } });
    expect(await voteStory(db, ids.bia!, id, 1, t)).toEqual({ vote: 1, votes: [0, 1] });
    await expect(voteStory(db, ids.bia!, id, 0, t)).rejects.toMatchObject({ code: 'ALREADY_VOTED' });
    await expect(voteStory(db, ids.ana!, id, 0, t)).rejects.toMatchObject({ code: 'OWN_STORY' });
    await likeStory(db, ids.caio!, id, true, t); // curtir sem ter marcado como visto também conta
    expect((await storyViewers(db, ids.ana!, id)).map((v) => [v.nickname, v.liked])).toEqual([
      ['caio', true],
      ['bia', false],
    ]);
    await expect(storyViewers(db, ids.bia!, id)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    const late = new Date(t.getTime() + 25 * 3_600_000);
    await expect(voteStory(db, ids.caio!, id, 0, late)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await db
      .update(settings)
      .set({ value: ['proibido'] })
      .where(eq(settings.key, 'feed.blocked_words'));
    await expect(
      createStory(db, ids.ana!, '', t, [], { poll: { ...poll, question: 'É proibido?' } }),
    ).rejects.toMatchObject({ code: 'CONTENT_BLOCKED' });
    await db.update(settings).set({ value: [] }).where(eq(settings.key, 'feed.blocked_words'));
  });

  it('publicação automática do governo: uma vez, sem autor, com curtida, comentário e remoção', async () => {
    const auto = async () => (await listFeed(db, ids.ana!)).items.filter((x) => x.auto);
    expect(await publishCitySummary(db)).toBe(false); // nada pronto ainda
    await db.insert(townWorks).values({ work: 'posto', status: 'concluida', closedAt: new Date() });
    expect(await publishCitySummary(db)).toBe(true);
    expect(await publishCitySummary(db)).toBe(false);
    const post = { key: 'work:hospital', ministry: 'saude' as const, body: 'Obra pronta: Hospital.' };
    expect(await db.transaction((tx) => publishGovPost(tx, post))).toBe(true);
    expect(await db.transaction((tx) => publishGovPost(tx, post))).toBe(false);
    const [first, second] = await auto();
    expect(first).toMatchObject({
      auto: { art: 'work-hospital', route: '/mundo#obra/hospital' },
      author: { userId: '', nickname: 'Ministério da Saúde' },
      mine: false,
    });
    expect(second!.body).toContain('1 obra pronta: Posto de saúde.');
    expect((await listFeed(db, ids.ana!, { following: true })).items.some((x) => x.auto)).toBe(false);

    const id = first!.id;
    expect(await toggleLike(db, ids.ana!, id)).toEqual({ liked: true, likes: 1 });
    await addComment(db, ids.bia!, id, 'Que bom!');
    await reportContent(db, ids.caio!, { targetType: 'post', targetId: id, reason: 'teste de denúncia' });
    expect((await moderationQueue(db)).find((x) => x.targetId === id)).toMatchObject({ author: null });
    await decideReports(db, ids.eli!, {
      targetType: 'post',
      targetId: id,
      decision: 'improcedente',
      note: 'está certo',
    });
    await expect(removeOwnPost(db, ids.ana!, id)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await removeGovPost(db, ids.eli!, id);
    expect(await auto()).toHaveLength(1);
    // Removida, não volta. Desligada, não publica.
    expect(await db.transaction((tx) => publishGovPost(tx, post))).toBe(false);
    await db.update(settings).set({ value: 0 }).where(eq(settings.key, 'feed.auto_posts'));
    expect(await db.transaction((tx) => publishGovPost(tx, { ...post, key: 'work:creche' }))).toBe(false);
    await db.update(settings).set({ value: 1 }).where(eq(settings.key, 'feed.auto_posts'));
  });
});
