import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sql } from 'kysely';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/server/app.ts';
import { extensions, startHourlyHooks, type ServerExtension } from '../src/server/extensions.ts';
import { Problem } from '../src/server/http/problem.ts';
import { migrate, MIGRATIONS_TABLE } from '../src/server/migrate.ts';
import { testDbUrl } from './global-setup.ts';
import { client, setupClub, testApp } from './helpers.ts';

// The extension points a fork uses, and that nothing changes while none is registered.
const ctx = await testApp();
let cookie = '';
beforeAll(async () => {
  cookie = (await setupClub(ctx.app)).cookie;
});
// A fork's own entry (src/cloud) is loaded by now; these tests look at the hooks alone.
const own = extensions.splice(0);
afterAll(async () => {
  extensions.push(...own);
  await ctx.close();
});
afterEach(() => { extensions.length = 0; });

const use = (ext: Omit<ServerExtension, 'name'>) => extensions.push({ name: 'test', ...ext });
const upload = (url = '/files') => ctx.app.inject({ method: 'POST', url: `/api/v1${url}`, headers: { cookie, 'content-type': 'application/octet-stream', 'x-file-name': 'a.pdf' }, payload: 'abc' });

describe('limits', () => {
  it('asks assertCanAdd before a file is stored, and its Problem refuses', async () => {
    const asked: unknown[] = [];
    use({ limits: { assertCanAdd: async ({ what, bytes }) => void asked.push({ what, bytes }) } });
    const first = await upload();
    expect(first.statusCode).toBe(201);
    expect((await upload(`/files/${first.json().id}/versions`)).statusCode).toBe(201);
    expect((await upload('/receipts/files')).statusCode).toBe(201);
    expect(asked).toEqual(Array(3).fill({ what: 'file', bytes: 3 }));

    extensions.length = 0;
    use({ limits: { assertCanAdd: async () => { throw new Problem(402, 'limit', 'Grenze erreicht.'); } } });
    for (const url of ['/files', '/receipts/files']) expect((await upload(url)).statusCode).toBe(402);
    expect(await ctx.db.selectFrom('file').select('id').execute()).toHaveLength(3);
  });

  it('lets writeGuard refuse every writing API request while reads go on', async () => {
    const api = client(ctx.app, { cookie });
    const seen: string[] = [];
    use({ limits: { writeGuard: async (req) => {
      seen.push(`${req.method} ${req.routeOptions.url} ${req.actor ? 'actor' : 'none'}`);
      throw new Problem(423, 'read-only', 'Nur lesen.');
    } } });
    expect((await api.post('/groups', { name: 'Gesperrt', kind: 'team' })).status).toBe(423);
    expect((await api.get('/groups')).status).toBe(200);
    expect(seen).toEqual(['POST /api/v1/groups actor']);
  });

  it('is a no-op without extensions', async () => {
    expect((await upload()).statusCode).toBe(201);
  });
});

describe('server extensions', () => {
  it('registers a plugin and refuses a bad config', async () => {
    use({ plugin: async (app) => { app.get('/ext-probe', async () => ({ ok: true })); } });
    const app = await buildApp(ctx.db, { serveWeb: false });
    expect((await app.inject('/ext-probe')).json()).toEqual({ ok: true });
    await app.close();

    use({ checkConfig: () => { throw new Error('PROBE_KEY fehlt.'); } });
    await expect(buildApp(ctx.db, { serveWeb: false })).rejects.toThrow('PROBE_KEY fehlt.');
  });

  it('runs migrations from an extension folder after the built-in ones and refuses a repeated file name', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'ext-mig-'));
    const applied = async () => (await sql`select 1 from ${sql.table(MIGRATIONS_TABLE)} where name = 'zz_ext_probe.sql'`.execute(ctx.db)).rows.length;
    try {
      await writeFile(join(dir, 'zz_ext_probe.sql'), 'select 1;');
      use({ migrations: [dir] });
      await migrate(testDbUrl, () => {});
      expect(await applied()).toBe(1);
      await writeFile(join(dir, '0001_init.sql'), 'select 1;');
      await expect(migrate(testDbUrl, () => {})).rejects.toThrow('0001_init.sql exists twice');
    } finally {
      await sql`delete from ${sql.table(MIGRATIONS_TABLE)} where name = 'zz_ext_probe.sql'`.execute(ctx.db);
      await rm(dir, { recursive: true });
    }
  });

  it('runs hourly hooks on their own: one that throws or hangs stops nobody, a running one is not started twice', async () => {
    const errors: string[] = [];
    const run = () => startHourlyHooks(ctx.db, (name, err) => void errors.push(`${name}: ${(err as Error).message}`));
    const ran = { hangs: 0, works: 0 };
    let finish = () => {};
    extensions.push(
      { name: 'throws', hourly: () => { throw new Error('sync'); } },
      { name: 'rejects', hourly: async () => { throw new Error('async'); } },
      { name: 'hangs', hourly: () => { ran.hangs++; return new Promise<void>((resolve) => { finish = resolve; }); } },
      { name: 'works', hourly: async () => void ran.works++ },
    );
    run();
    await expect.poll(() => errors).toEqual(['throws: sync', 'rejects: async']);
    expect(ran).toEqual({ hangs: 1, works: 1 });

    run();
    expect(errors.at(-1)).toMatch(/^hangs: .*still going/);
    await expect.poll(() => ran).toEqual({ hangs: 1, works: 2 });

    finish();
    await new Promise((resolve) => setImmediate(resolve));
    run();
    expect(ran.hangs).toBe(2);
    finish();
  });
});
