import { createHash, randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { sql } from 'kysely';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { config } from '../src/server/config.ts';
import { createDecryptedFileStream, createDecryptStream, decrypt, decryptBytes, encrypt, encryptFileToFile, ensureOrgKeyLoaded, evictOrgKey, unwrapOrgKey } from '../src/server/crypto.ts';
import { createDb, verifyTenantRoles } from '../src/server/db.ts';
import { getBlob, putBlob, sha256Of } from '../src/server/files/store.ts';
import { processJobs } from '../src/server/jobs/worker.ts';
import { processQueue } from '../src/server/mail/worker.ts';
import { runWithOrg } from '../src/server/rls.ts';
import { purgeTenant } from '../src/server/tenantPurge.ts';
import { client, enrollTotp, reset, testApp } from './helpers.ts';

config.filesDir = await mkdtemp(join(tmpdir(), 'ov-mt-hardening-'));
const ctx = await testApp();
const TOKEN = 'h'.repeat(40);
const testDbUrl = process.env.TEST_DATABASE_URL ?? 'postgres://openverein:openverein@localhost:54329/openverein_test';

function unzip(buf: Buffer) {
  const out = new Map<string, Buffer>();
  let o = 0;
  while (o < buf.length && buf.readUInt32LE(o) === 0x04034b50) {
    const size = buf.readUInt32LE(o + 18);
    const nameLen = buf.readUInt16LE(o + 26);
    const extraLen = buf.readUInt16LE(o + 28);
    out.set(buf.subarray(o + 30, o + 30 + nameLen).toString('utf8'), inflateRawSync(buf.subarray(o + 30 + nameLen + extraLen, o + 30 + nameLen + extraLen + size)));
    o += 30 + nameLen + extraLen + size;
  }
  return out;
}

const operator = (method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, payload?: unknown) =>
  ctx.app.inject({ method, url: `/api/v1/operator${url}`, headers: { 'x-operator-token': TOKEN }, ...(payload ? { payload: payload as object } : {}) });

async function createClubWithAdmin(name: string, host: string, email: string) {
  const t = await operator('POST', '/tenants', { clubName: name, hostname: host, adminName: 'Ada Admin', adminEmail: email });
  expect(t.statusCode, t.body).toBe(201);
  const token = t.json().inviteLink.split('#')[1];
  const res = await ctx.app.inject({ method: 'POST', url: '/api/v1/auth/accept-invite', headers: { host }, payload: { token, password: 'ein-sehr-langes-passwort' } });
  expect(res.statusCode, res.body).toBe(200);
  const cookie = String(res.headers['set-cookie']).split(';')[0]!;
  return { id: t.json().id as string, cookie, admin: client(ctx.app, { cookie, host }), host };
}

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

describe('multi-tenant hardening', () => {
  it('enforces PostgreSQL RLS strictly per tenant and blocks operator tables for openverein_app', async () => {
    const a = await createClubWithAdmin('TSV A', 'rls-a.example.org', 'a@rls.example.org');
    const b = await createClubWithAdmin('SV B', 'rls-b.example.org', 'b@rls.example.org');
    const ma = (await a.admin.post('/members', { firstName: 'Anna', lastName: 'Alpha', joinDate: '2024-01-01' })).body;
    const mb = (await b.admin.post('/members', { firstName: 'Bert', lastName: 'Beta', joinDate: '2024-01-01' })).body;
    const receiptA = await ctx.db.insertInto('receipt').values({ organization_id: a.id, supplier: 'Shop A', receipt_date: '2026-01-01', total_cents: 1000, file_id: null }).returning('id').executeTakeFirstOrThrow();
    const accountA = await ctx.db.selectFrom('ledger_account').select('id').where('organization_id', '=', a.id).executeTakeFirstOrThrow();
    await ctx.db.insertInto('receipt_line').values({ receipt_id: receiptA.id, position: 1, gross_cents: 1000, account_id: accountA.id }).execute();

    // Without app.current_org_id, openverein_app sees 0 rows.
    await ctx.db.transaction().execute(async (tx) => {
      await sql`set local role openverein_app`.execute(tx);
      const count = await tx.selectFrom('member').select(sql<number>`count(*)::int`.as('n')).executeTakeFirstOrThrow();
      expect(count.n).toBe(0);
      await expect(tx.selectFrom('operator_event').select('id').execute()).rejects.toThrow();
      await expect(tx.selectFrom('instance_setting').select('key').execute()).rejects.toThrow();
      await expect(sql`select public.ov_purge_tenant(${a.id}::uuid)`.execute(tx)).rejects.toThrow();
    });

    // Inside runWithOrg(a.id), queries without WHERE organization_id only see club A (including child & session tables).
    await runWithOrg(a.id, async () => {
      const members = await ctx.db.selectFrom('member').select('id').execute();
      expect(members.map((m) => m.id)).toEqual([ma.id]);
      const orgs = await ctx.db.selectFrom('organization').select('id').execute();
      expect(orgs.map((o) => o.id)).toEqual([a.id]);
      const lines = await ctx.db.selectFrom('receipt_line').select('receipt_id').execute();
      expect(lines).toHaveLength(1);
      const sessions = await ctx.db.selectFrom('session').select('user_id').execute();
      expect(sessions).toHaveLength(1);

      // Cross-tenant UPDATE/DELETE affects 0 rows.
      const updated = await ctx.db.updateTable('member').set({ status: 'former' }).where('id', '=', mb.id).executeTakeFirst();
      expect(Number(updated.numUpdatedRows)).toBe(0);
      const deleted = await ctx.db.deleteFrom('member').where('id', '=', mb.id).executeTakeFirst();
      expect(Number(deleted.numDeletedRows)).toBe(0);

      // Cross-tenant INSERT fails with RLS policy violation.
      await expect(
        ctx.db.insertInto('person').values({ organization_id: b.id, last_name: 'Forbidden' }).execute(),
      ).rejects.toThrow();
    });

    // Inside runWithOrg(b.id), club A's receipt_line and session are invisible.
    await runWithOrg(b.id, async () => {
      const members = await ctx.db.selectFrom('member').select('id').execute();
      expect(members.map((m) => m.id)).toEqual([mb.id]);
      const lines = await ctx.db.selectFrom('receipt_line').select('receipt_id').execute();
      expect(lines).toHaveLength(0);
    });
  });

  it('requires RLS and an openverein_app policy on every non-global table without FORCE on table owner', async () => {
    const GLOBAL_TABLES = new Set([
      'schema_migration',
      'instance_setting',
      'operator_event',
      'portal_verify_failure',
      'ov_active_purge',
    ]);
    const rows = (
      await sql<{ name: string; rls: boolean; forced: boolean; has_policy: boolean }>`
        select
          c.relname as name,
          c.relrowsecurity as rls,
          c.relforcerowsecurity as forced,
          exists (
            select 1 from pg_policy p
            join pg_roles r on r.oid = any(p.polroles)
            where p.polrelid = c.oid and r.rolname = 'openverein_app'
          ) as has_policy
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind = 'r'
        order by c.relname
      `.execute(ctx.db)
    ).rows;
    const missing = rows
      .filter((r) => !GLOBAL_TABLES.has(r.name) && (!r.rls || !r.has_policy))
      .map((r) => r.name);
    expect(missing).toEqual([]);
    // Table owner (systemPool) must not be blocked by FORCE ROW LEVEL SECURITY on non-superuser owners.
    expect(rows.filter((r) => r.forced).map((r) => r.name)).toEqual([]);
  });

  it('verifies tenant roles at startup and fails when a role lacks openverein_app membership', async () => {
    await expect(verifyTenantRoles(ctx.db)).resolves.toBeUndefined();
    const plainRole = `ov_plain_${randomBytes(4).toString('hex')}`;
    const plainPass = randomBytes(16).toString('hex');
    await sql.raw(`create role ${plainRole} login nosuperuser nocreatedb nocreaterole nobypassrls password '${plainPass}'`).execute(ctx.db);
    const plainUrl = new URL(testDbUrl);
    plainUrl.username = plainRole;
    plainUrl.password = plainPass;
    const plainDb = createDb(plainUrl.toString());
    try {
      await expect(verifyTenantRoles(plainDb)).rejects.toThrow(/openverein_app/);
    } finally {
      await plainDb.destroy();
      await sql.raw(`drop role if exists ${plainRole}`).execute(ctx.db);
    }
  });

  it('uses distinct per-org DEKs (v2), keeps legacy v1 readable, and drops data_key_encrypted from exports', async () => {
    const a = await createClubWithAdmin('TSV A', 'dek-a.example.org', 'a@dek.example.org');
    const b = await createClubWithAdmin('SV B', 'dek-b.example.org', 'b@dek.example.org');
    const rowA = await ctx.db.selectFrom('organization').select('data_key_encrypted').where('id', '=', a.id).executeTakeFirstOrThrow();
    const rowB = await ctx.db.selectFrom('organization').select('data_key_encrypted').where('id', '=', b.id).executeTakeFirstOrThrow();
    expect(rowA.data_key_encrypted).toMatch(/^k1:/);
    expect(rowB.data_key_encrypted).toMatch(/^k1:/);
    expect(rowA.data_key_encrypted).not.toBe(rowB.data_key_encrypted);

    const keyA = await ensureOrgKeyLoaded(ctx.db, a.id);
    const keyB = await ensureOrgKeyLoaded(ctx.db, b.id);
    const ctA = encrypt('DE02120300000000202051', keyA);
    expect(ctA).toMatch(/^v2:/);
    expect(decrypt(ctA, keyA)).toBe('DE02120300000000202051');
    expect(() => decrypt(ctA, keyB)).toThrow();

    // Legacy v1 ciphertext (no org key) still decrypts cleanly.
    const legacyCt = encrypt('DE89370400440532013000');
    expect(legacyCt).toMatch(/^v1:/);
    expect(decrypt(legacyCt, keyA)).toBe('DE89370400440532013000');

    // Neither wrapped nor raw DEK appears in full export.
    const rawHex = unwrapOrgKey(rowA.data_key_encrypted!).raw.toString('hex');
    const rawB64 = unwrapOrgKey(rowA.data_key_encrypted!).raw.toString('base64');
    const zipRes = await operator('GET', `/tenants/${a.id}/export.zip`);
    expect(zipRes.statusCode).toBe(200);
    const files = unzip(zipRes.rawPayload);
    const orgJsonl = files.get('data/organization.jsonl')!.toString('utf8');
    expect(orgJsonl).not.toContain('data_key_encrypted');
    expect(orgJsonl).not.toContain(rowA.data_key_encrypted!);
    expect(orgJsonl).not.toContain(rawHex);
    expect(orgJsonl).not.toContain(rawB64);
  });

  it('stores blobs per org, falls back to legacy global layout, and deletes org dir on purge', async () => {
    const a = await createClubWithAdmin('TSV A', 'fs-a.example.org', 'a@fs.example.org');
    const bytes = Buffer.from('club-a-secret-doc');
    const sha = await putBlob(a.id, bytes);
    const orgPath = join(config.filesDir, a.id, sha.slice(0, 2), sha);
    const globalPath = join(config.filesDir, sha.slice(0, 2), sha);
    expect(existsSync(orgPath)).toBe(true);
    expect(existsSync(globalPath)).toBe(false);
    expect(await getBlob(a.id, sha)).toEqual(bytes);

    // Legacy global blob still readable via fallback.
    const legacy = Buffer.from('legacy-global-blob');
    const legacySha = sha256Of(legacy);
    await mkdir(join(config.filesDir, legacySha.slice(0, 2)), { recursive: true });
    await writeFile(join(config.filesDir, legacySha.slice(0, 2), legacySha), legacy);
    expect(await getBlob(a.id, legacySha)).toEqual(legacy);

    // Purging the club removes its entire file directory immediately.
    await purgeTenant(ctx.db, a.id, 'fs-a.example.org');
    expect(existsSync(join(config.filesDir, a.id))).toBe(false);
  });

  it('purges a club with immutable invoices, journal and audit log using a non-superuser role', async () => {
    const a = await createClubWithAdmin('TSV Purge', 'purge-nsu.example.org', 'a@purge.example.org');
    await enrollTotp(ctx.app, a.cookie, undefined, a.host);
    await a.admin.patch('/organization', { street: 'Platz 1', postalCode: '12345', city: 'Musterstadt' });
    const m = (await a.admin.post('/members', { firstName: 'Anna', lastName: 'Alpha', email: 'anna@purge.example.org', street: 'Weg 1', postalCode: '12345', city: 'Musterstadt', joinDate: '2024-01-01' })).body;
    const inv = (await a.admin.post('/invoices', { memberId: m.id, lines: [{ text: 'Beitrag', unitCents: 6000 }] })).body;
    expect((await a.admin.post(`/invoices/${inv.id}/issue`, {})).status).toBe(200);
    expect((await a.admin.post(`/invoices/${inv.id}/payments`, { amountCents: 6000, bookedOn: '2026-01-05', method: 'cash' })).status).toBe(201);

    // Direct DELETE on immutable rows still fails even for the table owner.
    await expect(ctx.db.deleteFrom('invoice').where('id', '=', inv.id).execute()).rejects.toThrow(/cannot be deleted/);
    await expect(ctx.db.deleteFrom('audit_event').where('organization_id', '=', a.id).execute()).rejects.toThrow(/append-only/);

    const opRole = `ov_test_op_${randomBytes(4).toString('hex')}`;
    const opPass = randomBytes(16).toString('hex');
    await sql.raw(`create role ${opRole} login nosuperuser nocreatedb nocreaterole nobypassrls password '${opPass}'`).execute(ctx.db);
    await sql.raw(`grant openverein_operator to ${opRole}`).execute(ctx.db);
    const opUrl = new URL(testDbUrl);
    opUrl.username = opRole;
    opUrl.password = opPass;
    const opDb = createDb(opUrl.toString());
    try {
      const deleted = await purgeTenant(opDb, a.id, 'purge-nsu.example.org');
      expect(deleted).toMatchObject({ organization: 1, invoice: 1, member: 1 });
      // operator_event survives and remains append-only even during/after purge.
      const events = await ctx.db.selectFrom('operator_event').select('action').where('organization_id', '=', a.id).execute();
      expect(events.map((e) => e.action)).toEqual(['tenant.purged']);
      await expect(ctx.db.deleteFrom('operator_event').where('organization_id', '=', a.id).execute()).rejects.toThrow(/append-only/);
    } finally {
      await opDb.destroy();
      await sql.raw(`drop role if exists ${opRole}`).execute(ctx.db);
    }
  });

  it('scopes stale delivery cleanup to the active club and skips idle clubs in mail worker', async () => {
    const a = await createClubWithAdmin('TSV Mail A', 'mail-a.example.org', 'a@mail.example.org');
    const b = await createClubWithAdmin('SV Mail B', 'mail-b.example.org', 'b@mail.example.org');
    const pa = (await a.admin.post('/members', { firstName: 'Anna', lastName: 'Alpha', email: 'anna@mail.example.org', joinDate: '2024-01-01' })).body.personId;
    const pb = (await b.admin.post('/members', { firstName: 'Bert', lastName: 'Beta', email: 'bert@mail.example.org', joinDate: '2024-01-01' })).body.personId;
    const msgA = await ctx.db.insertInto('message').values({ organization_id: a.id, subject: 'Hi A', body: 'Body A', recipient_filter: {}, created_by_label: 'System' }).returning('id').executeTakeFirstOrThrow();
    const msgB = await ctx.db.insertInto('message').values({ organization_id: b.id, subject: 'Hi B', body: 'Body B', recipient_filter: {}, created_by_label: 'System' }).returning('id').executeTakeFirstOrThrow();

    // Club A has a queued delivery; club B is paused with a stale sending delivery.
    await ctx.db.updateTable('organization').set({ mail_paused_reason: 'Test pause' }).where('id', '=', b.id).execute();
    await ctx.db.insertInto('delivery').values({ organization_id: a.id, message_id: msgA.id, person_id: pa, email: 'anna@mail.example.org', status: 'queued' }).execute();
    const staleB = await ctx.db.insertInto('delivery').values({ organization_id: b.id, message_id: msgB.id, person_id: pb, email: 'bert@mail.example.org', status: 'sending', attempts: 3, claimed_at: new Date(Date.now() - 3_600_000) }).returning('id').executeTakeFirstOrThrow();

    await processQueue(ctx.db);
    // Club B's stale row must NOT have been mutated while processing club A!
    const bAfter = await ctx.db.selectFrom('delivery').select('status').where('id', '=', staleB.id).executeTakeFirstOrThrow();
    expect(bAfter.status).toBe('sending');
  });

  it('streams full exports with OVS2 chunked encryption and detects truncation', async () => {
    const a = await createClubWithAdmin('TSV Stream', 'stream.example.org', 'a@stream.example.org');
    await enrollTotp(ctx.app, a.cookie, undefined, a.host);
    const bigPayload = randomBytes(150 * 1024); // spans 3 × 64 KiB OVS2 chunks
    const docSha = await putBlob(a.id, bigPayload);
    await ctx.db.insertInto('file').values({ organization_id: a.id, folder_id: null, member_id: null, purpose: 'document', sha256: docSha, size_bytes: bigPayload.length, mime_type: 'application/octet-stream', name: 'big.bin', retention_class: 'temporary', retain_until: null, uploaded_by: null }).execute();

    // Full export job stores OVS2 encrypted blob and streams decrypted ZIP via link.
    const started = await a.admin.post('/exports/full', {});
    expect(started.status, JSON.stringify(started.body)).toBe(202);
    expect(await processJobs(ctx.db)).toBe(1);
    const job = (await a.admin.get(`/jobs/${started.body.id}`)).body;
    const f = await ctx.db.selectFrom('file').select(['organization_id', 'sha256']).where('id', '=', job.resultFileId).executeTakeFirstOrThrow();
    const rawBlob = await getBlob(f.organization_id, f.sha256);
    expect(rawBlob.subarray(0, 4).toString('ascii')).toBe('OVS2');

    const link = (await a.admin.post(`/exports/full/${job.resultFileId}/link`, {})).body.url as string;
    const downloaded = await ctx.app.inject({ url: link, headers: { cookie: a.cookie, host: a.host } });
    expect(downloaded.statusCode).toBe(200);
    const plainSha = createHash('sha256').update(downloaded.rawPayload).digest('hex');
    const dlAudit = await ctx.db.selectFrom('audit_event').select('diff').where('organization_id', '=', a.id).where('action', '=', 'export.full_downloaded').executeTakeFirstOrThrow();
    expect((dlAudit.diff as { sha256?: [null, string] }).sha256?.[1]).toBe(plainSha);
    const files = unzip(downloaded.rawPayload);
    const manifest = JSON.parse(files.get('manifest.json')!.toString('utf8'));
    for (const [name, hash] of Object.entries(manifest.files)) {
      expect(createHash('sha256').update(files.get(name)!).digest('hex')).toBe(hash);
    }
    expect(files.get(`files/${docSha}`)).toEqual(bigPayload);

    // Operator streaming endpoint produces an identical valid ZIP with verified hashes.
    const opZip = await operator('GET', `/tenants/${a.id}/export.zip`);
    expect(opZip.statusCode).toBe(200);
    expect(unzip(opZip.rawPayload).get(`files/${docSha}`)).toEqual(bigPayload);

    // Truncating an OVS2 stream fails authentication.
    const orgKey = await ensureOrgKeyLoaded(ctx.db, a.id);
    const src = join(config.filesDir, 'plain-trunc.bin');
    const dst = join(config.filesDir, 'enc-trunc.ovs2');
    await writeFile(src, bigPayload);
    await encryptFileToFile(src, dst, orgKey);
    const { readFile } = await import('node:fs/promises');
    const fullEnc = await readFile(dst);
    expect(decryptBytes(fullEnc, orgKey)).toEqual(bigPayload);
    expect(() => decryptBytes(fullEnc.subarray(0, fullEnc.length - 10), orgKey)).toThrow();
    await new Promise<void>((resolve, reject) => {
      const dec = createDecryptStream(orgKey);
      dec.on('error', () => resolve());
      dec.on('end', () => reject(new Error('truncated stream unexpectedly succeeded')));
      dec.resume();
      dec.end(fullEnc.subarray(0, 20 + 20 + 10));
    });

    // Aborting createDecryptedFileStream closes it cleanly without leaking file descriptors.
    const decStream = createDecryptedFileStream(dst, orgKey);
    await new Promise<void>((resolve) => {
      decStream.once('close', resolve);
      decStream.destroy();
    });

    // Corrupting 1 byte in a stored export fails the HTTP download cleanly without crashing the server.
    const blobPath = join(config.filesDir, f.organization_id, f.sha256.slice(0, 2), f.sha256);
    const { readFile: rf } = await import('node:fs/promises');
    const original = await rf(blobPath);
    const tampered = Buffer.from(original);
    tampered[tampered.length - 1] = tampered[tampered.length - 1]! ^ 0xff;
    await writeFile(blobPath, tampered);
    const link2 = (await a.admin.post(`/exports/full/${job.resultFileId}/link`, {})).body.url as string;
    await expect(ctx.app.inject({ url: link2, headers: { cookie: a.cookie, host: a.host } })).rejects.toThrow(/destroyed before completion/);
    // Server process stays healthy after a corrupted export stream.
    expect((await ctx.app.inject({ url: '/api/v1/health' })).statusCode).toBe(200);
  });

  it('does not cache an org DEK when ensureOrgKeyLoaded is called multiple times inside a rolled-back transaction', async () => {
    const a = await createClubWithAdmin('TSV Rollback', 'rollback-dek.example.org', 'a@rollback.example.org');
    await ctx.db.updateTable('organization').set({ data_key_encrypted: null }).where('id', '=', a.id).execute();
    evictOrgKey(a.id);

    await expect(
      ctx.db.transaction().execute(async (tx) => {
        const k1 = await ensureOrgKeyLoaded(tx, a.id);
        const k2 = await ensureOrgKeyLoaded(tx, a.id);
        expect(k2.raw).toEqual(k1.raw);
        throw new Error('force rollback');
      }),
    ).rejects.toThrow('force rollback');

    // After rollback, organization.data_key_encrypted is still null and cache must NOT hold the rolled-back key.
    const row = await ctx.db.selectFrom('organization').select('data_key_encrypted').where('id', '=', a.id).executeTakeFirstOrThrow();
    expect(row.data_key_encrypted).toBeNull();
    const freshKey = await ensureOrgKeyLoaded(ctx.db, a.id);
    const persisted = await ctx.db.selectFrom('organization').select('data_key_encrypted').where('id', '=', a.id).executeTakeFirstOrThrow();
    expect(unwrapOrgKey(persisted.data_key_encrypted!).raw).toEqual(freshKey.raw);
  });
});
