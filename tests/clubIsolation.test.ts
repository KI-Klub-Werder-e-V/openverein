import { sql } from 'kysely';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { asClub, asOperator, NO_CLUB } from '../src/server/club.ts';
import { enforceClubIsolation } from '../src/server/clubIsolation.ts';
import { config } from '../src/server/config.ts';
import { createDb } from '../src/server/db.ts';
import { client, reset, testApp, testUrl } from './helpers.ts';

const ctx = await testApp();
const db = createDb(testUrl, { perClub: true });
const TOKEN = 'o'.repeat(40);
afterAll(async () => {
  config.multiTenant = false;
  config.operatorToken = '';
  await db.destroy();
  await ctx.close();
});

const PASSWORD = 'ein-sehr-langes-passwort';
async function club(name: string) {
  const host = `${name}.example.org`;
  const made = (await ctx.app.inject({ method: 'POST', url: '/api/v1/operator/tenants', headers: { 'x-operator-token': TOKEN }, payload: { clubName: name, hostname: host, adminName: 'Ada Admin', adminEmail: `ada@${host}` } })).json();
  const res = await ctx.app.inject({ method: 'POST', url: '/api/v1/auth/accept-invite', headers: { host }, payload: { token: made.inviteLink.split('#')[1], password: PASSWORD } });
  expect(res.statusCode).toBe(200);
  const cookie = `ov_session=${res.cookies.find((c) => c.name === 'ov_session')!.value}`;
  await sql`insert into person (organization_id, last_name) values (${made.id}, ${`Person ${name}`})`.execute(ctx.db);
  return { id: made.id as string, host, cookie };
}
let a: Awaited<ReturnType<typeof club>>;
let b: Awaited<ReturnType<typeof club>>;
beforeEach(async () => {
  config.multiTenant = false;
  await reset(ctx.db);
  config.multiTenant = true;
  config.operatorToken = TOKEN;
  a = await club('a');
  b = await club('b');
});

describe('PostgreSQL keeps clubs apart', () => {
  it('covers every table: a policy, or closed on purpose', async () => {
    // A new table without organization_id belongs in CHILDREN (exports/full.ts) or USER_CHILDREN (tenantPurge.ts).
    expect(await enforceClubIsolation(ctx.db)).toEqual(['instance_setting', 'operator_event', 'schema_migration']);
  });

  it('a query without a filter sees only the own club', async () => {
    const names = () => db.selectFrom('person').select('last_name').orderBy('last_name').execute().then((r) => r.map((x) => x.last_name));
    expect(await asClub(a.id, names)).toEqual(['Person a']);
    expect(await asClub(b.id, names)).toEqual(['Person b']);
    expect(await asClub(NO_CLUB, names)).toEqual([]);
    expect(await asOperator(names)).toEqual(['Person a', 'Person b']);
    expect(await asClub(a.id, () => db.selectFrom('organization').select('id').execute())).toEqual([{ id: a.id }]);
    // Tables without organization_id follow their parent.
    expect((await asClub(a.id, () => sql<{ user_id: string }>`select s.user_id from session s`.execute(db))).rows).toHaveLength(1);
  });

  it('refuses writes into another club and leaves its rows alone', async () => {
    await expect(asClub(a.id, () => sql`insert into person (organization_id, last_name) values (${b.id}, 'x')`.execute(db))).rejects.toThrow(/row-level security/);
    await expect(asClub(a.id, () => sql`update person set organization_id = ${b.id}`.execute(db))).rejects.toThrow(/row-level security/);
    await asClub(a.id, () => sql`update person set last_name = 'geändert'`.execute(db));
    await asClub(a.id, () => sql`delete from session`.execute(db));
    expect((await sql<{ n: string }>`select last_name as n from person order by 1`.execute(ctx.db)).rows.map((r) => r.n)).toEqual(['geändert', 'Person b']);
    expect((await sql`select 1 from session`.execute(ctx.db)).rows).toHaveLength(1);
    await expect(asClub(a.id, () => sql`select * from operator_event`.execute(db))).rejects.toThrow(/permission denied/);
  });

  it('keeps clubs apart when many requests share few connections, and after a rollback', async () => {
    await Promise.all(Array.from({ length: 200 }, (_, i) => {
      const own = i % 2 ? a : b;
      return asClub(own.id, () => db.transaction().execute(async (tx) => {
        const r = await sql<{ id: string }>`select id from organization`.execute(tx);
        expect(r.rows).toEqual([{ id: own.id }]);
        if (i % 5 === 0) throw new Error('rollback');
      })).catch((err: Error) => expect(err.message).toBe('rollback'));
    }));
  });

  it('refuses a database access nobody assigned to a club', async () => {
    await expect(sql`select 1`.execute(db)).rejects.toThrow(/without a club/);
    config.clubIsolation = false;
    await sql`select 1`.execute(db);
    config.clubIsolation = true;
  });

  it('a session counts only on its own club’s address', async () => {
    const me = (cookie: string, host: string) => ctx.app.inject({ url: '/api/v1/auth/me', headers: { cookie, host } }).then((r) => r.statusCode);
    expect(await me(a.cookie, a.host)).toBe(200);
    expect(await me(a.cookie, b.host)).toBe(401);
    expect(await me(a.cookie, 'unbekannt.example.org')).toBe(401);
  });

  it('one club without the barrier works as before', async () => {
    config.multiTenant = config.clubIsolation = false;
    expect((await client(ctx.app, { cookie: a.cookie }).get('/auth/me')).status).toBe(200);
    config.clubIsolation = true;
  });
});
