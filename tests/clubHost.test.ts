import { sql } from 'kysely';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/server/app.ts';
import { config } from '../src/server/config.ts';
import { reset, testApp } from './helpers.ts';

const ctx = await testApp();
// A route that forgets its club filter: what it sees is decided by the host name alone.
const probe = await buildApp(ctx.db, { serveWeb: false });
const clubs = async () => (await sql<{ id: string }>`select id from organization`.execute(ctx.db)).rows.map((r) => r.id);
probe.get('/api/v1/probe', clubs);
probe.post('/api/v1/probe', clubs);
await probe.ready();

const TOKEN = 'o'.repeat(40);
const PASSWORD = 'ein-sehr-langes-passwort';
afterAll(async () => {
  config.multiTenant = false;
  config.operatorToken = '';
  await probe.close();
  await ctx.close();
});

async function club(name: string) {
  const host = `${name}.example.org`;
  const made = (await ctx.app.inject({ method: 'POST', url: '/api/v1/operator/tenants', headers: { 'x-operator-token': TOKEN }, payload: { clubName: name, hostname: host, adminName: 'Ada Admin', adminEmail: `ada@${host}` } })).json();
  const res = await ctx.app.inject({ method: 'POST', url: '/api/v1/auth/accept-invite', headers: { host }, payload: { token: made.inviteLink.split('#')[1], password: PASSWORD } });
  expect(res.statusCode, res.body).toBe(200);
  return { id: made.id as string, host, cookie: `ov_session=${res.cookies.find((c) => c.name === 'ov_session')!.value}` };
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

describe('the host name decides the club', () => {
  it('a session counts only on its own club’s address', async () => {
    const me = (host: string) => ctx.app.inject({ url: '/api/v1/auth/me', headers: { cookie: a.cookie, host } }).then((r) => r.statusCode);
    expect(await me(a.host)).toBe(200);
    expect(await me(b.host)).toBe(401);
    expect(await me('unbekannt.example.org')).toBe(401);
  });

  it('a query without a club filter sees the club of the host, or nothing', async () => {
    for (const method of ['GET', 'POST'] as const) {
      const ask = async (host: string) => (await probe.inject({ method, url: '/api/v1/probe', headers: { host }, ...(method === 'POST' ? { payload: {} } : {}) })).json();
      expect(await ask(a.host)).toEqual([a.id]);
      expect(await ask(b.host)).toEqual([b.id]);
      expect(await ask('unbekannt.example.org')).toEqual([]);
    }
  });
});
