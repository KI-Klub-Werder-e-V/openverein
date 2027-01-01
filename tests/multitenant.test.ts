import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { sql } from 'kysely';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/server/app.ts';
import { config } from '../src/server/config.ts';
import { sha256 } from '../src/server/auth/session.ts';
import { encrypt } from '../src/server/crypto.ts';
import { replayErasures } from '../src/server/gdpr/service.ts';
import { client, enrollTotp, reset, testApp, totpNow } from './helpers.ts';

config.filesDir = await mkdtemp(join(tmpdir(), 'ov-tenants-'));

/** All entries of a ZIP from our writer (local headers, deflate), as text. */
function unzipText(z: Buffer) {
  let text = '';
  for (let at = 0; z.readUInt32LE(at) === 0x04034b50;) {
    const size = z.readUInt32LE(at + 18);
    const nameLen = z.readUInt16LE(at + 26);
    const start = at + 30 + nameLen + z.readUInt16LE(at + 28);
    text += inflateRawSync(z.subarray(start, start + size)).toString('latin1');
    at = start + size;
  }
  return text;
}

const ctx = await testApp();
const TOKEN = 'o'.repeat(40);
afterAll(() => {
  config.multiTenant = false;
  config.operatorToken = '';
  return ctx.close();
});
beforeEach(async () => {
  await reset(ctx.db);
  config.multiTenant = true;
  config.operatorToken = TOKEN;
});

const operator = (method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, payload?: unknown, token = TOKEN) =>
  ctx.app.inject({ method, url: `/api/v1/operator${url}`, headers: { 'x-operator-token': token }, ...(payload ? { payload: payload as object } : {}) });

/** Creates a club through the operator API and signs its admin in via the invitation. */
async function club(name: string, host: string, email: string, password = 'ein-sehr-langes-passwort') {
  const t = await operator('POST', '/tenants', { clubName: name, hostname: host, adminName: 'Ada Admin', adminEmail: email });
  expect(t.statusCode, t.body).toBe(201);
  expect(t.json().inviteLink).toMatch(new RegExp(`^https://${host.replaceAll('.', '\\.')}/einladung#`));
  const token = t.json().inviteLink.split('#')[1];
  const res = await ctx.app.inject({ method: 'POST', url: '/api/v1/auth/accept-invite', headers: { host }, payload: { token, password } });
  expect(res.statusCode, res.body).toBe(200);
  const cookie = String(res.headers['set-cookie']).split(';')[0]!;
  return { id: t.json().id as string, host, cookie, admin: client(ctx.app, { cookie, host }) };
}

describe('managed hosting (several clubs)', () => {
  it('provisions clubs through the operator, keeps them apart, and routes the portal by host name', async () => {
    expect((await operator('GET', '/tenants', undefined, 'falsch')).statusCode).toBe(401);
    expect((await ctx.app.inject({ method: 'POST', url: '/api/v1/setup', payload: { clubName: 'TSV Musterstadt 1890 e.V.', name: 'Erika Mustermann', email: 'x@example.org', password: 'korrekt-pferd-batterie' } })).statusCode).toBe(403);
    const a = await club('TSV A', 'verein-a.example.org', 'admin-a@example.org');
    const b = await club('SV B', 'verein-b.example.org', 'admin-b@example.org');
    expect((await operator('POST', '/tenants', { clubName: 'Dritt', hostname: 'verein-a.example.org', adminName: 'X Y', adminEmail: 'c@example.org' })).statusCode).toBe(409);
    expect((await operator('GET', '/tenants')).json().map((t: { hostname: string }) => t.hostname)).toEqual(['verein-a.example.org', 'verein-b.example.org']);

    // An access signs in only on its own club's host name.
    const login = (host: string) => ctx.app.inject({ method: 'POST', url: '/api/v1/auth/login', headers: { host }, payload: { email: 'admin-a@example.org', password: 'ein-sehr-langes-passwort' } });
    expect((await login('verein-b.example.org')).statusCode).toBe(401);
    expect((await login('verein-a.example.org')).statusCode).toBe(200);

    const bert = (await b.admin.post('/members', { firstName: 'Bert', lastName: 'Beta', email: 'bert@example.org', joinDate: '2024-01-01' })).body.id;
    await a.admin.post('/members', { firstName: 'Anna', lastName: 'Alpha', email: 'anna@example.org', joinDate: '2024-01-01' });
    // Club A sees nothing of club B.
    expect((await a.admin.get(`/members/${bert}`)).status).toBe(404);
    expect((await a.admin.get('/members')).body.items.map((m: { lastName: string }) => m.lastName)).toEqual(['Alpha']);

    // The portal issues a code only in the club of the host name the request came in on.
    const ask = (host: string, email: string) => ctx.app.inject({ method: 'POST', url: '/api/v1/portal/auth/request-code', headers: { host }, payload: { email } });
    await ask('verein-a.example.org', 'bert@example.org');
    await ask('verein-b.example.org', 'bert@example.org');
    await new Promise((r) => setTimeout(r, 200));
    const codes = await ctx.db.selectFrom('login_code').select('organization_id').execute();
    expect(codes.map((c) => c.organization_id)).toEqual([b.id]);
    expect((await ask('unbekannt.example.org', 'bert@example.org')).statusCode).toBe(200);
  });

  it('hands a leaving club its export and then deletes it completely, leaving the other club untouched', async () => {
    const a = await club('TSV A', 'verein-a.example.org', 'admin-a@example.org');
    const b = await club('SV B', 'verein-b.example.org', 'admin-b@example.org');
    for (const c of [a, b]) {
      await enrollTotp(ctx.app, c.cookie, undefined, c.host);
      await c.admin.patch('/organization', { street: 'Platz 1', postalCode: '12345', city: 'Musterstadt' });
      const m = (await c.admin.post('/members', { firstName: 'Anna', lastName: 'Alpha', email: 'anna@example.org', street: 'Weg 1', postalCode: '12345', city: 'Musterstadt', joinDate: '2024-01-01' })).body;
      const created = await c.admin.post('/invoices', { memberId: m.id, lines: [{ text: 'Beitrag', unitCents: 6000 }] });
      expect(created.status, JSON.stringify(created.body)).toBe(201);
      const inv = created.body;
      const issued = await c.admin.post(`/invoices/${inv.id}/issue`, {});
      expect(issued.status, JSON.stringify(issued.body)).toBe(200);
      await c.admin.post(`/invoices/${inv.id}/payments`, { amountCents: 6000, bookedOn: '2026-01-05', method: 'cash' });
    }
    const count = async (table: string, org: string) => Number((await sql<{ n: number }>`select count(*)::int as n from ${sql.table(table)} where organization_id = ${org}`.execute(ctx.db)).rows[0]!.n);
    const bBefore = { invoice: await count('invoice', b.id), journal: await count('journal_entry', b.id), audit: await count('audit_event', b.id) };

    const zip = await operator('GET', `/tenants/${a.id}/export.zip`);
    expect(zip.statusCode).toBe(200);
    expect(zip.headers['content-disposition']).toContain('openverein-verein-a.example.org.zip');
    expect(zip.rawPayload.subarray(0, 2).toString()).toBe('PK');

    expect((await operator('DELETE', `/tenants/${a.id}`, { confirmHostname: 'verein-b.example.org' })).statusCode).toBe(400);
    const gone = await operator('DELETE', `/tenants/${a.id}`, { confirmHostname: 'Verein-A.example.org' });
    expect(gone.statusCode, gone.body).toBe(200);
    expect(gone.json().deleted).toMatchObject({ organization: 1, invoice: 1, member: 1 });
    for (const t of ['invoice', 'journal_entry', 'member', 'person', 'app_user', 'audit_event']) expect(await count(t, a.id)).toBe(0);
    expect((await operator('GET', '/tenants')).json().map((t: { hostname: string }) => t.hostname)).toEqual(['verein-b.example.org']);
    expect({ invoice: await count('invoice', b.id), journal: await count('journal_entry', b.id), audit: await count('audit_event', b.id) }).toEqual(bBefore);
    // The remaining club works as before, and the deleted host name signs nobody in.
    expect((await b.admin.get('/members')).body.items).toHaveLength(1);
    expect((await ctx.app.inject({ method: 'POST', url: '/api/v1/auth/login', headers: { host: 'verein-a.example.org' }, payload: { email: 'admin-a@example.org', password: 'ein-sehr-langes-passwort' } })).statusCode).toBe(401);
    expect((await operator('DELETE', `/tenants/${a.id}`, { confirmHostname: 'verein-a.example.org' })).statusCode).toBe(404);
  });

  it('refuses to delete a club while a row of another club points into it, and deletes nothing', async () => {
    const a = await club('TSV A', 'verein-a.example.org', 'admin-a@example.org');
    const b = await club('SV B', 'verein-b.example.org', 'admin-b@example.org');
    const anna = (await a.admin.post('/members', { firstName: 'Anna', lastName: 'Alpha', joinDate: '2024-01-01' })).body;
    const bert = (await b.admin.post('/members', { firstName: 'Bert', lastName: 'Beta', joinDate: '2024-01-01' })).body;
    // A cross-club reference the app never creates, made by hand: club B's member sits in club A's household.
    const hh = await ctx.db.insertInto('household').values({ organization_id: a.id, name: 'Familie Alpha', payer_person_id: anna.personId }).returning('id').executeTakeFirstOrThrow();
    await ctx.db.updateTable('member').set({ household_id: hh.id }).where('id', '=', bert.id).execute();
    const count = async (org: string) => Number((await sql<{ n: number }>`select (select count(*) from member where organization_id = ${org}) + (select count(*) from person where organization_id = ${org}) as n`.execute(ctx.db)).rows[0]!.n);
    const before = await count(a.id);

    const res = await operator('DELETE', `/tenants/${a.id}`, { confirmHostname: 'verein-a.example.org' });
    expect(res.statusCode, res.body).toBe(409);
    expect(res.json().type).toMatch(/purge-dangling$/);
    expect(res.json().title).toContain('member_household_id_fkey');
    // Rolled back: club A is complete, and the replica mode did not outlive the transaction.
    expect(await count(a.id)).toBe(before);
    expect((await operator('GET', '/tenants')).json()).toHaveLength(2);
    expect((await sql<{ r: string }>`select current_setting('session_replication_role') as r`.execute(ctx.db)).rows[0]!.r).toBe('origin');
  });

  it('catches a reference from another schema, keeps the OIDC secret out of the export, and records operator actions', async () => {
    const a = await club('TSV A', 'verein-a.example.org', 'admin-a@example.org');
    await ctx.db.updateTable('organization').set({ oidc_enabled: true, oidc_issuer: 'https://idp.example.org', oidc_client_id: 'ov', oidc_client_secret_encrypted: encrypt('streng-geheimes-oidc-secret'), paypal_client_id: 'pp', paypal_client_secret_encrypted: encrypt('streng-geheimes-paypal-secret') }).where('id', '=', a.id).execute();
    const zip = await operator('GET', `/tenants/${a.id}/export.zip`);
    expect(zip.statusCode).toBe(200);
    expect(zip.headers['cache-control']).toBe('private, no-store');
    const text = unzipText(zip.rawPayload);
    expect(text).toContain('verein-a.example.org');
    expect(text).not.toContain('streng-geheimes-oidc-secret');
    expect(text).not.toContain('oidc_client_secret');
    expect(text).not.toContain('streng-geheimes-paypal-secret');
    expect(text).not.toContain('paypal_client_secret');

    const user = await ctx.db.selectFrom('app_user').select('id').where('organization_id', '=', a.id).executeTakeFirstOrThrow();
    await sql`create schema ext; create table ext.link (user_id uuid references public.app_user (id)); insert into ext.link values (${sql.lit(user.id)})`.execute(ctx.db);
    try {
      const res = await operator('DELETE', `/tenants/${a.id}`, { confirmHostname: 'verein-a.example.org' });
      expect(res.statusCode, res.body).toBe(409);
      expect(res.json().title).toContain('ext.link');
    } finally {
      await sql`drop schema ext cascade`.execute(ctx.db);
    }
    expect((await operator('DELETE', `/tenants/${a.id}`, { confirmHostname: 'verein-a.example.org' })).statusCode).toBe(200);
    const events = await ctx.db.selectFrom('operator_event').select(['action', 'organization_id']).orderBy('at').execute();
    expect(events.map((e) => e.action)).toEqual(['tenant.exported', 'tenant.purged']);
    await expect(ctx.db.deleteFrom('operator_event').execute()).rejects.toThrow();

    // Restoring an older backup brings the club back; start-up deletes it again.
    await ctx.db.insertInto('organization').values({ id: a.id, name: 'TSV A', hostname: 'verein-a.example.org' }).execute();
    await replayErasures(ctx.db, { warn: () => undefined });
    expect(await ctx.db.selectFrom('organization').select('id').where('id', '=', a.id).executeTakeFirst()).toBeUndefined();
  });

  it('keeps public forms and calendars on their own host, sends from the operator address, and refuses private OIDC issuers', async () => {
    const a = await club('TSV A', 'verein-a.example.org', 'admin-a@example.org');
    await enrollTotp(ctx.app, a.cookie, undefined, a.host);
    const form = await a.admin.post('/application-forms', { slug: 'mitmachen-a', title: 'Mitglied werden', groupIds: [], consentText: 'Satzung', askMandate: false });
    expect(form.status, JSON.stringify(form.body)).toBe(201);
    const get = (host: string) => ctx.app.inject({ url: '/api/v1/public/forms/mitmachen-a', headers: { host } });
    expect((await get('verein-a.example.org')).statusCode).toBe(200);
    expect((await get('verein-b.example.org')).statusCode).toBe(404);
    const cal = (await a.admin.post('/calendars', { name: 'Spielplan', public: true, publicOrigins: [] })).body;
    const events = (host: string) => ctx.app.inject({ url: `/api/v1/public/calendars/${cal.id}/events`, headers: { host } });
    expect((await events('verein-a.example.org')).statusCode).toBe(200);
    expect((await events('verein-b.example.org')).statusCode).toBe(404);

    const { senderOf } = await import('../src/server/mail/transport.ts');
    const sender = senderOf({ name: 'TSV A', mail_from_name: null, mail_from_address: 'vorstand@verein-b.de', mail_reply_to: null });
    expect(sender.address).not.toBe('vorstand@verein-b.de');
    expect(sender.replyTo).toBe('vorstand@verein-b.de');

    const before = config.oidcAllowHttp;
    config.oidcAllowHttp = false;
    try {
      const r = await a.admin.put('/settings/oidc', { enabled: true, issuer: 'https://127.0.0.1/realm', clientId: 'x', clientSecret: 'y', label: null });
      expect(r.status).toBe(400);
    } finally {
      config.oidcAllowHttp = before;
    }
  });

  it('tells Caddy which host names get a certificate, without throttling it', async () => {
    await club('TSV A', 'verein-a.example.org', 'admin-a@example.org');
    const perMinute = config.rateLimitPerMinute;
    config.rateLimitPerMinute = 3;
    const app = await buildApp(ctx.db, { serveWeb: false });
    config.rateLimitPerMinute = perMinute;
    const ask = async (domain: string, headers = {}) => {
      const r = await app.inject({ url: `/api/v1/system/tls-allowed?domain=${domain}`, headers: { host: 'app:3300', ...headers } });
      expect(r.body).toBe('');
      return r.statusCode;
    };
    try {
      expect(await ask('verein-a.example.org')).toBe(200);
      expect(await ask('Verein-A.example.org')).toBe(200);
      expect(await ask(new URL(config.publicUrl).hostname)).toBe(200);
      for (const d of ['verein-b.example.org', 'x.verein-a.example.org', 'example.org', '']) expect(await ask(d)).toBe(404);
      // From outside (through the proxy) the limit counts.
      const outside = () => app.inject({ url: '/api/v1/system/tls-allowed?domain=verein-a.example.org', headers: { 'x-forwarded-for': '203.0.113.9' } });
      const codes = [];
      for (let i = 0; i < 4; i++) codes.push((await outside()).statusCode);
      expect(codes).toEqual([200, 200, 200, 429]);
      expect(await ask('verein-a.example.org')).toBe(200);
      config.multiTenant = false;
      expect(await ask('verein-a.example.org')).toBe(404);
      expect(await ask(new URL(config.publicUrl).hostname)).toBe(404);
    } finally {
      await app.close();
    }
  });

  it('accepts and ends sign-ins, and accepts API keys, only on the host name of their own club', async () => {
    const a = await club('TSV A', 'verein-a.example.org', 'admin-a@example.org');
    const b = await club('SV B', 'verein-b.example.org', 'admin-b@example.org');
    const elsewhere = [b.host, 'unbekannt.example.org'];
    await enrollTotp(ctx.app, a.cookie, undefined, a.host);
    const get = async (url: string, headers: Record<string, string>) => (await ctx.app.inject({ url: `/api/v1${url}`, headers })).statusCode;
    const logout = (url: string, headers: Record<string, string>) => ctx.app.inject({ method: 'POST', url: `/api/v1${url}`, headers, payload: {} });

    // API key of the club: a role, no person.
    const role = ((await a.admin.get('/roles')).body as { id: string; name: string }[]).find((r) => r.name === 'Admin')!;
    const key = await a.admin.post('/api-tokens', { name: 'Website', roleId: role.id });
    expect(key.status, JSON.stringify(key.body)).toBe(201);
    const authorization = `Bearer ${key.body.token}`;
    expect(await get('/members', { host: a.host, authorization })).toBe(200);
    for (const host of elsewhere) expect(await get('/members', { host, authorization })).toBe(401);

    // Member portal.
    await a.admin.post('/members', { firstName: 'Anna', lastName: 'Alpha', email: 'anna@example.org', birthDate: '1990-01-01', joinDate: '2024-01-01' });
    await ctx.db.insertInto('portal_session').values({ token_hash: sha256('portal-a'), organization_id: a.id, email: 'anna@example.org', expires_at: new Date(Date.now() + 3_600_000) }).execute();
    const cookie = 'ov_portal=portal-a';
    expect(await get('/portal/me', { host: a.host, cookie })).toBe(200);
    for (const host of elsewhere) {
      expect(await get('/portal/me', { host, cookie })).toBe(401);
      expect((await logout('/portal/auth/logout', { host, cookie })).statusCode).toBe(200);
    }
    expect(await get('/portal/me', { host: a.host, cookie })).toBe(200);
    for (let i = 0; i < 2; i++) expect((await logout('/portal/auth/logout', { host: a.host, cookie })).statusCode).toBe(200);
    expect(await get('/portal/me', { host: a.host, cookie })).toBe(401);

    // Administration: signing out elsewhere leaves the session alone; at home it ends, and twice or without a cookie is fine.
    for (const host of elsewhere) expect((await logout('/auth/logout', { host, cookie: a.cookie })).statusCode).toBe(204);
    expect(await get('/auth/me', { host: a.host, cookie: a.cookie })).toBe(200);
    for (const headers of [{ host: a.host, cookie: a.cookie }, { host: a.host, cookie: a.cookie }, { host: a.host }] as Record<string, string>[]) expect((await logout('/auth/logout', headers)).statusCode).toBe(204);
    expect(await get('/auth/me', { host: a.host, cookie: a.cookie })).toBe(401);
  });

  describe('the same address in two clubs', () => {
    const A = 'verein-a.example.org';
    const B = 'verein-b.example.org';
    const email = 'kasse@example.org';
    const post = (host: string, url: string, payload: object) => ctx.app.inject({ method: 'POST', url: `/api/v1${url}`, headers: { host }, payload });
    const login = (host: string, password: string) => post(host, '/auth/login', { email, password });
    const both = async () => [await club('TSV A', A, email, 'passwort-von-verein-a'), await club('SV B', B, 'Kasse@example.org', 'passwort-von-verein-b')] as const;

    it('keeps two accounts with their own passwords, sessions and locks', async () => {
      const [a, b] = await both();
      const inA = await login(A, 'passwort-von-verein-a');
      expect(inA.json().organization.id).toBe(a.id);
      expect((await login(B, 'passwort-von-verein-b')).json().organization.id).toBe(b.id);
      // The other club's password, and a host without a club, look like any wrong password.
      const wrong = await login(A, 'ein-falsches-passwort');
      expect(wrong.statusCode).toBe(401);
      for (const r of [await login(B, 'passwort-von-verein-a'), await login('unbekannt.example.org', 'passwort-von-verein-a')]) expect([r.statusCode, r.json().type, r.json().title]).toEqual([401, wrong.json().type, wrong.json().title]);

      // Club A's session cookie opens nothing on club B's host, and stays valid at home.
      const me = (host: string, cookie: string) => ctx.app.inject({ url: '/api/v1/auth/me', headers: { host, cookie } });
      for (const host of [B, 'unbekannt.example.org']) expect((await me(host, a.cookie)).statusCode).toBe(401);
      expect((await me(A, a.cookie)).json().organization.id).toBe(a.id);

      // An attack on club A locks the account there and nowhere else.
      for (let i = 0; i < 5; i++) await login(A, 'ein-falsches-passwort');
      expect((await login(A, 'passwort-von-verein-a')).statusCode).toBe(401);
      expect((await login(B, 'passwort-von-verein-b')).statusCode).toBe(200);
      const users = await ctx.db.selectFrom('app_user').select(['organization_id', 'failed_logins', 'locked_until']).execute();
      expect(users.find((u) => u.organization_id === a.id)!.locked_until).not.toBeNull();
      expect(users.find((u) => u.organization_id === b.id)).toMatchObject({ failed_logins: 0, locked_until: null });
    });

    it('refuses a second access with the address inside one club', async () => {
      const [a] = await both();
      await enrollTotp(ctx.app, a.cookie, 'passwort-von-verein-a', A);
      const role = ((await a.admin.get('/roles')).body as { id: string }[])[0]!;
      const r = await a.admin.post('/users', { name: 'Noch Eine', email: 'KASSE@example.org', grants: [{ roleId: role.id }] });
      expect(r.status, JSON.stringify(r.body)).toBe(409);
      expect(r.body.detail).toBe('Es gibt schon ein Konto mit dieser E-Mail-Adresse.');
    });

    it('resets the password and redeems links only in the club of the host name', async () => {
      const [a, b] = await both();
      const hash = async (id: string) => (await ctx.db.selectFrom('app_user').select('reset_token_hash').where('organization_id', '=', id).executeTakeFirstOrThrow()).reset_token_hash;
      const unknown = await post('unbekannt.example.org', '/auth/password/forgot', { email });
      const known = await post(B, '/auth/password/forgot', { email });
      expect([unknown.statusCode, unknown.body]).toEqual([known.statusCode, known.body]);
      await expect.poll(() => hash(b.id)).not.toBeNull();
      expect(await hash(a.id)).toBeNull();

      const token = 'r'.repeat(43);
      await ctx.db.updateTable('app_user').set({ reset_token_hash: sha256(token) }).where('organization_id', '=', b.id).execute();
      const redeem = (host: string) => post(host, '/auth/password/reset', { token, password: 'ganz-neu-in-verein-b' });
      for (const host of [A, 'unbekannt.example.org']) expect((await redeem(host)).json().type).toMatch(/invalid-reset$/);
      expect((await redeem(B)).statusCode).toBe(200);
      expect((await login(B, 'ganz-neu-in-verein-b')).statusCode).toBe(200);
      expect((await login(A, 'passwort-von-verein-a')).statusCode).toBe(200);

      // An invitation too: refused elsewhere, and still good at home.
      const c = await operator('POST', '/tenants', { clubName: 'FC C', hostname: 'verein-c.example.org', adminName: 'Ada Admin', adminEmail: email });
      const accept = (host: string) => post(host, '/auth/accept-invite', { token: c.json().inviteLink.split('#')[1], password: 'passwort-von-verein-c' });
      const refused = await accept(A);
      expect(refused.json().type).toMatch(/invalid-invite$/);
      expect(refused.headers['set-cookie']).toBeUndefined();
      expect((await accept('verein-c.example.org')).json().organization.id).toBe(c.json().id);
    });

    it('asks for the second factor of the club\'s own account only, on its own host', async () => {
      const [a] = await both();
      const { secret } = await enrollTotp(ctx.app, a.cookie, 'passwort-von-verein-a', A);
      expect((await login(B, 'passwort-von-verein-b')).json().totpRequired).toBeUndefined();
      const { ticket } = (await login(A, 'passwort-von-verein-a')).json();
      const code = totpNow(secret, 1);
      expect((await post(B, '/auth/login/totp', { ticket, code })).statusCode).toBe(401);
      expect((await post(A, '/auth/login/totp', { ticket, code })).json().organization.id).toBe(a.id);
    });
  });
});
