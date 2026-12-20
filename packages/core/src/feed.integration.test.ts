import { createDb, feedPosts, prepareTestDatabase, profiles, seedDefaults, users } from '@nd/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  addComment,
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
});
