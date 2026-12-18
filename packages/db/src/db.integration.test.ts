import { DEFAULT_SETTINGS } from '@nd/shared';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  auditLog,
  createDb,
  getStatus,
  prepareTestDatabase,
  runMigrations,
  seedDefaults,
  setStatus,
  settings,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!baseUrl)('banco (integração)', () => {
  let url: string;
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];

  beforeAll(async () => {
    url = await prepareTestDatabase(baseUrl!, 'db');
    ({ db, pool } = createDb(url));
  });
  afterAll(() => pool.end());

  it('migrations idempotentes', async () => {
    await runMigrations(url);
  });

  it('seed insere o catálogo e não sobrescreve valores alterados', async () => {
    const first = await seedDefaults(db);
    expect(first.settings).toBe(DEFAULT_SETTINGS.length);
    await db.execute(sql`update settings set value = '1' where key = 'citizen.initial_balance'`);
    const second = await seedDefaults(db);
    expect(second.settings).toBe(0);
    const [row] = await db
      .select()
      .from(settings)
      .where(sql`key = 'citizen.initial_balance'`);
    expect(row?.value).toBe(1);

    // A descrição vem do código: volta ao texto do catálogo, sem tocar no valor.
    await db.execute(sql`update settings set description = 'velha' where key = 'citizen.initial_balance'`);
    await seedDefaults(db);
    const [again] = await db
      .select()
      .from(settings)
      .where(sql`key = 'citizen.initial_balance'`);
    expect(again?.description).toBe(
      DEFAULT_SETTINGS.find((d) => d.key === 'citizen.initial_balance')!.description,
    );
    expect(again?.value).toBe(1);
  });

  it('audit_log é somente inserção', async () => {
    await db.insert(auditLog).values({ action: 'test', entity: 'x' });
    await expect(db.execute(sql`update audit_log set action = 'y'`)).rejects.toThrow();
    await expect(db.execute(sql`delete from audit_log`)).rejects.toThrow();
    await expect(db.execute(sql`truncate audit_log`)).rejects.toThrow();
    const rows = await db.select().from(auditLog);
    expect(rows).toHaveLength(1);
  });

  it('system_status faz upsert', async () => {
    await setStatus(db, 'worker.heartbeat', { n: 1 });
    await setStatus(db, 'worker.heartbeat', { n: 2 });
    expect((await getStatus(db, 'worker.heartbeat'))?.value).toEqual({ n: 2 });
    expect(await getStatus(db, 'nada')).toBeNull();
  });
});
