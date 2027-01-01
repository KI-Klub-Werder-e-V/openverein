import { randomUUID } from 'node:crypto';
import { codeAt, currentStep } from '../src/server/auth/totp.ts';
import { MIGRATIONS_TABLE } from '../src/server/migrate.ts';
import { sql } from 'kysely';
import { buildApp } from '../src/server/app.ts';
import { hashPassword } from '../src/server/auth/password.ts';
import { insertSession } from '../src/server/auth/session.ts';
import { createClub } from '../src/server/routes/auth.ts';
import { createDb, type Db } from '../src/server/db.ts';

const url = process.env.TEST_DATABASE_URL ?? 'postgres://openverein:openverein@localhost:54329/openverein_test';

export async function testApp() {
  const db = createDb(url);
  await reset(db);
  const app = await buildApp(db, { serveWeb: false, authRateLimit: 10_000 });
  await app.ready();
  return { app, db, close: async () => { await app.close(); await db.destroy(); } };
}

/**
 * Empties every table except the migration log. The audit log refuses TRUNCATE, so tests switch
 * triggers off for this one transaction (needs a superuser, which only the test database has).
 */
export async function reset(db: Db) {
  const { rows } = await sql<{ tablename: string }>`select tablename from pg_tables where schemaname = 'public' and tablename <> ${MIGRATIONS_TABLE}`.execute(db);
  if (!rows.length) return;
  await db.transaction().execute(async (tx) => {
    await sql`set local session_replication_role = replica`.execute(tx);
    await sql.raw(`truncate ${rows.map((r) => `"${r.tablename}"`).join(', ')} restart identity cascade`).execute(tx);
  });
}

type App = Awaited<ReturnType<typeof testApp>>['app'];

/** Runs the first-run setup and returns the session cookie header for later requests. */
export async function setupClub(app: App, overrides: Partial<{ clubName: string; email: string; password: string }> = {}) {
  const res = await app.inject({
    method: 'POST',
    url: '/api/v1/setup',
    payload: { clubName: 'TSV Musterstadt 1890 e.V.', name: 'Erika Mustermann', email: 'erika@example.org', password: 'korrekt-pferd-batterie', ...overrides },
  });
  if (res.statusCode !== 201) throw new Error(`setup failed: ${res.body}`);
  const cookie = `ov_session=${res.cookies.find((c) => c.name === 'ov_session')!.value}`;
  // Admins hold finance write rights, so they use TOTP; enrolling also confirms the session for ten minutes.
  const totp = await enrollTotp(app, cookie, overrides.password ?? 'korrekt-pferd-batterie');
  return { cookie, me: res.json(), totp };
}

/** Sets up TOTP for the signed-in user; returns the secret and the recovery codes. */
export async function enrollTotp(app: App, cookie: string, password = 'ein-sehr-langes-passwort', host?: string) {
  const headers = { cookie, ...(host ? { host } : {}) };
  const setup = await app.inject({ method: 'POST', url: '/api/v1/auth/totp/setup', headers, payload: { password } });
  if (setup.statusCode !== 200) throw new Error(`totp setup failed: ${setup.body}`);
  const secret = setup.json().secret as string;
  const enable = await app.inject({ method: 'POST', url: '/api/v1/auth/totp/enable', headers, payload: { code: codeAt(secret, currentStep()) } });
  if (enable.statusCode !== 200) throw new Error(`totp enable failed: ${enable.body}`);
  return { secret, recoveryCodes: enable.json().recoveryCodes as string[] };
}

/** The TOTP code for the next time step (codes may not repeat within a step). */
export const totpNow = (secret: string, offset = 0) => codeAt(secret, currentStep() + offset);

/** JSON request helper bound to a cookie or bearer token, and under managed hosting to a club's host name. */
export function client(app: App, auth: { cookie?: string; token?: string; host?: string }) {
  const headers = { ...(auth.host ? { host: auth.host } : {}), ...(auth.cookie ? { cookie: auth.cookie } : {}), ...(auth.token ? { authorization: `Bearer ${auth.token}` } : {}) };
  const call = async (method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, payload?: unknown) => {
    // A fresh idempotency key per call, as the web client does.
    // PATCH needs If-Match; tests that are not about concurrency overwrite on purpose (`*`).
    const res = await app.inject({ method, url: `/api/v1${url}`, headers: method === 'POST' ? { ...headers, 'idempotency-key': randomUUID() } : method === 'PATCH' ? { 'if-match': '*', ...headers } : headers, ...(method === 'GET' ? {} : { payload: (payload ?? {}) as object }) });
    return { status: res.statusCode, body: res.body ? (res.headers['content-type']?.includes('json') ? res.json() : res.body) : null, headers: res.headers };
  };
  return {
    get: (url: string) => call('GET', url),
    post: (url: string, body?: unknown) => call('POST', url, body),
    patch: (url: string, body?: unknown) => call('PATCH', url, body),
    put: (url: string, body?: unknown) => call('PUT', url, body),
    del: (url: string) => call('DELETE', url),
  };
}

/** Creates a user with a built-in role (optionally scoped), accepts the invite and returns a cookie. */
export async function userWithRole(app: App, adminCookie: string, builtinName: string, scopeGroupIds: string[] | null = null, email = `${builtinName.toLowerCase().replace(/\W/g, '')}@example.org`) {
  const admin = client(app, { cookie: adminCookie });
  const roles = (await admin.get('/roles')).body as { id: string; name: string }[];
  const role = roles.find((r) => r.name === builtinName)!;
  const created = await admin.post('/users', { name: builtinName + ' Test', email, grants: [{ roleId: role.id, scopeGroupIds }] });
  if (created.status !== 201) throw new Error(JSON.stringify(created.body));
  const res = await app.inject({ method: 'POST', url: '/api/v1/auth/accept-invite', payload: { token: created.body.inviteToken, password: 'ein-sehr-langes-passwort' } });
  if (res.statusCode !== 200) throw new Error(res.body);
  const cookie = `ov_session=${res.cookies.find((c) => c.name === 'ov_session')!.value}`;
  if (res.json().mfa?.required) await enrollTotp(app, cookie);
  return cookie;
}

/**
 * Lock order check: holds the invoice with the higher id, starts `request` (which names the higher id first) and,
 * once it waits for that lock, reports whether the lower id is free. Id order means the request already holds it.
 */
export async function lowerInvoiceHeldWhileWaiting(db: Db, ids: [string, string], request: (higherFirst: [string, string]) => Promise<unknown>) {
  const [low, high] = [...ids].sort() as [string, string];
  const { pending, lowFree } = await db.transaction().execute(async (tx) => {
    await tx.selectFrom('invoice').select('id').where('id', '=', high).forUpdate().execute();
    const pending = request([high, low]);
    for (let i = 0; i < 100; i++) {
      const { rows } = await sql<{ n: number }>`select count(*)::int as n from pg_stat_activity where wait_event_type = 'Lock' and query like '%from "invoice"%for update%'`.execute(db);
      if (rows[0]!.n) break;
      await new Promise((r) => setTimeout(r, 20));
    }
    const lowFree = await db.transaction().execute(async (t2) => {
      try {
        await sql`select id from invoice where id = ${low} for update nowait`.execute(t2);
        return true;
      } catch {
        return false;
      }
    });
    return { pending, lowFree };
  });
  return { held: !lowFree, result: await pending };
}

/**
 * Waits for something the server writes without awaiting it — the agent call log, say.
 * Polls until `check` returns a truthy value, then hands it back; throws after `timeoutMs`.
 */
export async function eventually<T>(check: () => Promise<T>, timeoutMs = 2000): Promise<NonNullable<T>> {
  const until = Date.now() + timeoutMs;
  for (;;) {
    const value = await check();
    if (value) return value as NonNullable<T>;
    if (Date.now() >= until) throw new Error(`Nach ${timeoutMs} ms immer noch nicht da.`);
    await new Promise((r) => setTimeout(r, 20));
  }
}

/** A second club beside the first, for isolation tests: the cookie of its admin, with a fresh second factor. */
export async function otherClub(app: App, db: Db) {
  const passwordHash = await hashPassword('ein-sehr-langes-passwort');
  const token = await db.transaction().execute(async (tx) => {
    const { user } = await createClub(tx, { name: 'Anderer Verein', isDemo: false, hostname: null, admin: { email: 'fremd@example.org', name: 'Fremd Admin', passwordHash } });
    // Opened directly: without MULTI_TENANT the sign-in knows one club only.
    return insertSession(tx, user.id);
  });
  const cookie = `ov_session=${token}`;
  await enrollTotp(app, cookie);
  return cookie;
}
