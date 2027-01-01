import { execFileSync } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { sql } from 'kysely';
import pg from 'pg';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/server/app.ts';
import { config } from '../src/server/config.ts';
import { encrypt } from '../src/server/crypto.ts';
import { createDb, type Db } from '../src/server/db.ts';
import { getBlob, putBlob, sweepFiles } from '../src/server/files/store.ts';
import { anonymise } from '../src/server/gdpr/service.ts';
import { processJobs } from '../src/server/jobs/worker.ts';
import { processQueue } from '../src/server/mail/worker.ts';
import { restoreClub } from '../src/server/restoreClub.ts';
import { clubTables, purgeTenant } from '../src/server/tenantPurge.ts';
import { processWebhooks } from '../src/server/webhooks/worker.ts';
import { testDbUrl } from './global-setup.ts';
import { client, reset } from './helpers.ts';

/** ovctl restore-club without Docker: the backup is a copy of the test database plus a tar of the files folder. */
const HOST_A = 'verein-a.example.org';
const HOST_B = 'verein-b.example.org';
const backupName = `${new URL(testDbUrl).pathname.slice(1)}_sicherung`;
const backupUrl = Object.assign(new URL(testDbUrl), { pathname: `/${backupName}` }).toString();
const root = await mkdtemp(join(tmpdir(), 'ov-restore-'));
const tar = join(root, 'files.tar.gz');
const before = { filesDir: config.filesDir };

let db: Db;
let app: Awaited<ReturnType<typeof buildApp>>;
async function open() {
  db = createDb(testDbUrl);
  app = await buildApp(db, { serveWeb: false, authRateLimit: 10_000 });
}
async function close() {
  await app?.close();
  await db?.destroy();
}
async function onServer(...statements: string[]) {
  const c = new pg.Client({ connectionString: Object.assign(new URL(testDbUrl), { pathname: '/postgres' }).toString() });
  await c.connect();
  for (const s of statements) await c.query(s);
  await c.end();
}

/** Creates a club through the operator API and signs its admin in via the invitation. */
async function club(name: string, hostname: string, adminEmail: string) {
  const t = await app.inject({ method: 'POST', url: '/api/v1/operator/tenants', headers: { 'x-operator-token': config.operatorToken }, payload: { clubName: name, hostname, adminName: 'Ada Admin', adminEmail } });
  const res = await app.inject({ method: 'POST', url: '/api/v1/auth/accept-invite', payload: { token: t.json().inviteLink.split('#')[1], password: 'ein-sehr-langes-passwort' } });
  expect(res.statusCode, res.body).toBe(200);
  return { id: t.json().id as string, admin: client(app, { cookie: String(res.headers['set-cookie']).split(';')[0]! }) };
}

/** Every row of a club as text, per table. */
async function rowsOf(d: Db, organizationId: string) {
  const out: Record<string, string[]> = {};
  for (const { table, where } of await clubTables(d, organizationId)) out[table] = (await sql<{ r: string }>`select t::text as r from ${sql.table(table)} t where ${where} order by 1`.execute(d)).rows.map((x) => x.r);
  return out;
}

const restore = (hostname = HOST_A) => restoreClub(db, backupUrl, hostname, createReadStream(tar), 'openverein-20270101-030000');
const person = (id: string) => db.selectFrom('person').select(['last_name', 'anonymised_at']).where('id', '=', id).executeTakeFirst();

let a: { id: string };
let b: { id: string };
let anna: { id: string; personId: string };
let gustav: { id: string; personId: string };
let sha: string;

beforeEach(async () => {
  await close();
  config.multiTenant = true;
  config.operatorToken = 'o'.repeat(40);
  config.filesDir = join(root, 'data/files');
  await rm(join(root, 'data'), { recursive: true, force: true });
  await mkdir(config.filesDir, { recursive: true });
  await open();
  await reset(db);
  const ca = await club('TSV A', HOST_A, 'admin-a@example.org');
  const cb = await club('SV B', HOST_B, 'admin-b@example.org');
  [a, b] = [ca, cb];
  anna = (await ca.admin.post('/members', { firstName: 'Anna', lastName: 'Alpha', email: 'anna@example.org', joinDate: '2024-01-01' })).body;
  gustav = (await ca.admin.post('/members', { firstName: 'Gustav', lastName: 'Gelöscht', email: 'gustav@example.org', joinDate: '2024-01-01' })).body;
  await cb.admin.post('/members', { firstName: 'Bert', lastName: 'Beta', joinDate: '2024-01-01' });
  const org = { organization_id: a.id };
  const user = await db.selectFrom('app_user').select('id').where('organization_id', '=', a.id).executeTakeFirstOrThrow();
  sha = await putBlob(Buffer.from('Satzung von Verein A'));
  await db.insertInto('file').values({ ...org, sha256: sha, size_bytes: 20, mime_type: 'text/plain', name: 'satzung.txt' } as never).execute();
  // A child table without organization_id.
  const hh = await db.insertInto('household').values({ ...org, name: 'Familie Alpha', payer_person_id: anna.personId }).returning('id').executeTakeFirstOrThrow();
  await sql`insert into household_rule (household_id, valid_from, kind, from_nth, percent_bp) values (${hh.id}, '2024-01-01', 'percent', 2, 5000)`.execute(db);
  // Waiting when the backup is taken: a mail, a webhook, a job, a password link. Two access tokens.
  const msg = await db.insertInto('message').values({ ...org, subject: 'Einladung', body: 'Hallo', recipient_filter: '{}', created_by_label: 'Ada' } as never).returning('id').executeTakeFirstOrThrow();
  await db.insertInto('delivery').values({ ...org, message_id: msg.id, person_id: anna.personId, member_id: anna.id, email: 'anna@example.org' } as never).execute();
  const hook = await db.insertInto('webhook').values({ ...org, url: 'https://hooks.example.org/x', secret_encrypted: encrypt('geheim'), topics: ['member'] } as never).returning('id').executeTakeFirstOrThrow();
  await db.insertInto('webhook_delivery').values({ ...org, webhook_id: hook.id, event: 'member.created', entity_type: 'member', entity_id: anna.id, occurred_at: new Date() } as never).execute();
  await db.insertInto('job').values({ ...org, kind: 'full_export', created_by: user.id } as never).execute();
  await db.updateTable('app_user').set({ reset_token_hash: 'alter-link', reset_expires_at: new Date(Date.now() + 3_600_000) }).where('id', '=', user.id).execute();
  const role = await db.selectFrom('role').select('id').where('organization_id', '=', a.id).executeTakeFirstOrThrow();
  for (const t of ['bleibt', 'widerrufen']) await db.insertInto('api_token').values({ ...org, name: t, prefix: t.slice(0, 4), token_hash: t, role_id: role.id, created_by: user.id, expires_at: new Date(Date.now() + 86_400_000) } as never).execute();

  // ---- The backup. ----
  await close();
  await onServer(`drop database if exists "${backupName}" with (force)`, `create database "${backupName}" template "${new URL(testDbUrl).pathname.slice(1)}"`);
  execFileSync('tar', ['-czf', tar, '-C', join(root, 'data'), '.']);
  await open();

  // ---- Both clubs go on working. ----
  await db.updateTable('person').set({ last_name: 'Verdorben' }).where('id', '=', anna.personId).execute();
  await db.insertInto('person').values({ ...org, last_name: 'Neu in A' } as never).execute();
  await db.insertInto('person').values({ organization_id: b.id, last_name: 'Neu in B' } as never).execute();
  await db.updateTable('api_token').set({ revoked_at: new Date() }).where('token_hash', '=', 'widerrufen').execute();
  await db.insertInto('suppression').values({ ...org, email_hash: 'abgemeldet', reason: 'unsubscribe' }).execute();
  // Its line in the erasure file is missing (disk full): only the database knows it.
  await db.transaction().execute((tx) => anonymise(tx, a.id, gustav.personId));
  await rm(join(config.filesDir, sha.slice(0, 2)), { recursive: true });
});
afterAll(async () => {
  await close();
  await onServer(`drop database if exists "${backupName}" with (force)`);
  await rm(root, { recursive: true, force: true });
  config.multiTenant = false;
  config.operatorToken = '';
  config.filesDir = before.filesDir;
});

describe('restore one club', () => {
  it('brings club A back from an older backup, leaves club B alone, and keeps erasures', async () => {
    const otherClub = await rowsOf(db, b.id);
    const backup = createDb(backupUrl);
    // A backup from before the newest migration.
    await sql`alter table operator_event drop constraint operator_event_action_check`.execute(backup);
    await sql`alter table operator_event add constraint operator_event_action_check check (action in ('tenant.exported', 'tenant.purged'))`.execute(backup);
    await sql`delete from schema_migration where name = '0165_tenant_restored.sql'`.execute(backup);
    const saved = await rowsOf(backup, a.id);
    await backup.destroy();

    const r = await restore();
    expect(r.erased).toBe(1);
    expect(await rowsOf(db, b.id)).toEqual(otherClub);

    // Untouched tables are identical to the backup, down to microseconds and ids (member: Gustav, anonymised again).
    const now = await rowsOf(db, a.id);
    const changed = Object.keys(saved).filter((t) => JSON.stringify(saved[t]) !== JSON.stringify(now[t])).sort();
    expect(changed).toEqual(['api_token', 'app_user', 'audit_event', 'delivery', 'erasure_log', 'job', 'member', 'message', 'person', 'session', 'suppression', 'webhook_delivery']);
    expect(saved.household_rule).toHaveLength(1);
    expect((await person(anna.personId))!.last_name).toBe('Alpha');
    expect(await db.selectFrom('person').select('id').where('last_name', '=', 'Neu in A').execute()).toEqual([]);
    expect((await getBlob(sha)).toString()).toBe('Satzung von Verein A');

    expect((await person(gustav.personId))!).toMatchObject({ last_name: 'Anonymisiert', anonymised_at: expect.any(Date) });
    expect((await db.selectFrom('erasure_log').select('person_id').where('organization_id', '=', a.id).execute()).every((e) => e.person_id === gustav.personId)).toBe(true);
    expect(now.suppression).toHaveLength(1);

    expect((await db.selectFrom('operator_event').select(['action', 'hostname', 'organization_id']).execute())).toEqual([{ action: 'tenant.restored', hostname: HOST_A, organization_id: a.id }]);
    expect(await db.selectFrom('audit_event').select('id').where('organization_id', '=', a.id).where('action', '=', 'organization.restored').execute()).toHaveLength(1);
    // Not recorded as a purge: the next start must not delete the club again.
    expect(await readFile(join(config.filesDir, 'erasure-log.jsonl'), 'utf8')).not.toContain('purge');
  });

  it('revives no sign-in, link or revoked token, and sends nothing again', async () => {
    await restore();
    expect(await sql`select 1 from session where user_id in (select id from app_user where organization_id = ${a.id})`.execute(db).then((r) => r.rows)).toEqual([]);
    expect(await db.selectFrom('app_user').select(['reset_token_hash', 'reset_expires_at', 'invite_token_hash']).where('organization_id', '=', a.id).execute()).toEqual([{ reset_token_hash: null, reset_expires_at: null, invite_token_hash: null }]);
    const tokens = await db.selectFrom('api_token').select(['name', 'revoked_at']).where('organization_id', '=', a.id).orderBy('name').execute();
    expect(tokens.map((t) => [t.name, t.revoked_at !== null])).toEqual([['bleibt', false], ['widerrufen', true]]);

    expect([await processQueue(db), await processWebhooks(db), await processJobs(db)]).toEqual([0, 0, 0]);
    expect((await db.selectFrom('delivery').select(['status', 'error']).where('organization_id', '=', a.id).execute())).toEqual([{ status: 'skipped', error: expect.stringContaining('zurückgespielt') }]);
    expect((await db.selectFrom('webhook_delivery').select('status').where('organization_id', '=', a.id).execute())).toEqual([{ status: 'failed' }]);
    expect((await db.selectFrom('job').select('status').where('organization_id', '=', a.id).execute())).toEqual([{ status: 'failed' }]);
  });

  it('holds back the file sweep until the restore has committed', async () => {
    const orphan = await putBlob(Buffer.from('gehört niemandem'));
    const old = new Date(Date.now() - 7_200_000);
    await utimes(join(config.filesDir, orphan.slice(0, 2), orphan), old, old);
    let during: number | undefined;
    async function* slowTar() {
      during = await sweepFiles(db);
      yield* createReadStream(tar);
    }
    await restoreClub(db, backupUrl, HOST_A, Readable.from(slowTar()), 'x');
    expect(during).toBe(0);
    expect(await sweepFiles(db)).toBe(1);
    expect((await getBlob(sha)).toString()).toBe('Satzung von Verein A');
  });

  it('refuses an unknown, reassigned or changed host name and changes nothing', async () => {
    const all = async () => [await rowsOf(db, a.id), await rowsOf(db, b.id)];
    const start = await all();
    await expect(restore('verein-c.example.org')).rejects.toThrow(/keinen Verein mit dem Hostnamen/);
    expect(await all()).toEqual(start);

    await db.updateTable('organization').set({ hostname: 'neu.example.org' }).where('id', '=', a.id).execute();
    await expect(restore()).rejects.toThrow(/heute einen anderen Hostnamen \(neu\.example\.org\)/);
    await db.updateTable('organization').set({ hostname: HOST_A }).where('id', '=', b.id).execute();
    await expect(restore()).rejects.toThrow(/gehört heute einem anderen Verein/);
    expect((await person(anna.personId))!.last_name).toBe('Verdorben');
  });

  it('refuses a club the operator deleted after the backup', async () => {
    await purgeTenant(db, a.id, HOST_A);
    await expect(restore()).rejects.toThrow(/endgültig gelöscht/);
    expect(await db.selectFrom('organization').select('hostname').execute()).toEqual([{ hostname: HOST_B }]);
  });

  it('rolls back completely when the backup does not fit, and when a file is missing in it', async () => {
    const start = await rowsOf(db, a.id);
    const backup = createDb(backupUrl);
    await backup.transaction().execute(async (tx) => {
      await sql`set local session_replication_role = replica`.execute(tx);
      await sql`update member set household_id = uuidv7() where id = ${anna.id}`.execute(tx);
    });
    await backup.destroy();
    await expect(restore()).rejects.toThrow(/Zurückspielen abgebrochen.*member_household_id_fkey/);
    expect(await rowsOf(db, a.id)).toEqual(start);

    // An address that is unique across all clubs went to club B meanwhile.
    await db.updateTable('app_user').set({ email: 'frueher-a@example.org' }).where('organization_id', '=', a.id).execute();
    await db.updateTable('app_user').set({ email: 'admin-a@example.org' }).where('organization_id', '=', b.id).execute();
    await expect(restore()).rejects.toThrow(/app_user gehört heute schon einem anderen Verein/);

    await rm(join(config.filesDir, sha.slice(0, 2)), { recursive: true });
    await mkdir(join(root, 'leer/files'), { recursive: true });
    await writeFile(join(root, 'leer/files/x'), '');
    execFileSync('tar', ['-czf', tar, '-C', join(root, 'leer'), '.']);
    await expect(restore()).rejects.toThrow(/fehlt in der Sicherung/);
    expect((await person(anna.personId))!.last_name).toBe('Verdorben');
    expect(await db.selectFrom('operator_event').select('id').execute()).toEqual([]);
  });
});
