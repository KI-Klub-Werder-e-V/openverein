import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { sql, type RawBuilder } from 'kysely';
import { audit } from './audit.ts';
import { createDb, type Db } from './db.ts';
import { blobExists, putBlob, sha256Of, SWEEP_LOCK } from './files/store.ts';
import { eraseAgain, lockErasures, readErasures } from './gdpr/service.ts';
import { Problem } from './http/problem.ts';
import { verifyDataKey } from './keyCheck.ts';
import { migrate, MIGRATIONS_TABLE } from './migrate.ts';
import { assertNoDanglingReferences, assertSuperuser, clubTables, deleteClubRows, lockClub } from './tenantPurge.ts';

/** Live sessions, one-time codes and notices that were waiting: deleted with the club and never taken from a backup. */
const LEAVE_OUT = new Set(['session', 'portal_session', 'login_code', 'webauthn_challenge', 'oauth_code', 'notification_queue']);
/** Today's rows stay and the backup only adds to them: erasures, unsubscribes and greetings that already went out. */
const MERGE = new Set(['erasure_log', 'suppression', 'greeting_sent']);
const NOT_RUN = 'Nicht ausgeführt: Der Verein wurde aus einer Sicherung zurückgespielt.';

const refuse = (title: string, detail?: string) => new Problem(409, 'restore-refused', title, detail);

/**
 * Puts one club back from a backup of the whole installation (ovctl restore-club). `sourceUrl` is a scratch database
 * holding the backup's dump, `filesTar` its files.tar.gz. The club's rows are replaced in one transaction with triggers
 * off, like a purge; persons erased since the backup are anonymised again before it commits, so nobody ever sees them.
 */
export async function restoreClub(db: Db, sourceUrl: string, hostname: string, filesTar: Readable, backup: string) {
  await migrate(sourceUrl);
  const source = createDb(sourceUrl);
  try {
    await verifyDataKey(source);
    const names = async (d: Db) => (await sql<{ name: string }>`select name from ${sql.table(MIGRATIONS_TABLE)} order by name`.execute(d)).rows.map((r) => r.name).join();
    if ((await names(source)) !== (await names(db))) throw refuse('Die Sicherung und diese Installation haben verschiedene Datenbankstände.', 'Die Sicherung stammt aus einer neueren Version. Bitte zuerst ./ovctl update.');
    const club = await source.selectFrom('organization').select(['id', 'name']).where('hostname', '=', hostname).executeTakeFirst();
    if (!club) throw refuse(`In der Sicherung gibt es keinen Verein mit dem Hostnamen ${hostname}.`);

    return await db.transaction().execute(async (tx) => {
      await assertSuperuser(tx);
      // Held until the commit: no file sweep removes a blob that the restored rows are about to reference.
      await sql`select pg_advisory_xact_lock(${SWEEP_LOCK})`.execute(tx);
      await lockClub(tx, club.id);
      await lockErasures(tx, club.id);
      const { entries, purged } = await readErasures(tx);
      if (purged.has(club.id)) throw refuse(`Der Verein ${hostname} wurde vom Betreiber endgültig gelöscht und wird nicht zurückgespielt.`);
      const holders = tx.selectFrom('organization').select(['id', 'hostname']).where((eb) => eb.or([eb('id', '=', club.id), eb('hostname', '=', hostname)]));
      assertHostname(await holders.execute(), club.id, hostname);

      await restoreBlobs(source, club.id, filesTar);

      // The lock waits for writes of the club that are still running and holds back new ones, as in a purge. The host
      // name may have changed while the files were unpacked: only the locked row counts.
      assertHostname(await holders.forUpdate().execute(), club.id, hostname);
      const valid = await validKeys(tx, club.id);
      await sql`set local session_replication_role = replica`.execute(tx);
      const tables = await clubTables(tx, club.id);
      await deleteClubRows(tx, tables.filter((t) => !MERGE.has(t.table)));
      const restored: Record<string, number> = {};
      for (const { table, where } of tables.filter((t) => !LEAVE_OUT.has(t.table))) {
        const n = await copyRows(source, tx, table, where);
        if (n) restored[table] = n;
      }
      await neutralise(tx, club.id, valid);
      await assertNoDanglingReferences(tx, 'Zurückspielen abgebrochen');
      await sql`set local session_replication_role = origin`.execute(tx);

      let erased = 0;
      for (const { o, p } of entries) if (o === club.id && (await eraseAgain(tx, o, p))) erased++;
      await tx.insertInto('operator_event').values({ action: 'tenant.restored', organization_id: club.id, hostname, detail: JSON.stringify({ backup, restored, erasedAgain: erased }) }).execute();
      await audit(tx, club.id, null, { action: 'organization.restored', entityType: 'organization', entityId: club.id, diff: { backup: [null, backup] } });
      return { id: club.id, name: club.name, restored, erased };
    });
  } catch (err) {
    // An address, form link or similar that is unique across all clubs is taken by another club today.
    const e = err as { code?: string; table?: string; constraint?: string };
    if (e.code === '23505') throw refuse(`Zurückspielen abgebrochen: Ein Eintrag in ${e.table} gehört heute schon einem anderen Verein (${e.constraint}). Nichts wurde geändert.`);
    throw err;
  } finally {
    await source.destroy();
  }
}

function assertHostname(live: { id: string; hostname: string | null }[], clubId: string, hostname: string) {
  if (live.some((o) => o.id !== clubId)) throw refuse(`Der Hostname ${hostname} gehört heute einem anderen Verein.`);
  if (live.some((o) => o.hostname !== hostname)) throw refuse(`Der Verein hat heute einen anderen Hostnamen (${live[0]!.hostname ?? 'keinen'}).`, `Stelle ihn zuerst über die Betreiber-API wieder auf ${hostname} um.`);
}

/** Brings back the club's files that are missing from the store; the others are left alone. */
async function restoreBlobs(source: Db, organizationId: string, filesTar: Readable) {
  const missing: string[] = [];
  for (const { sha256 } of await source.selectFrom('file').select('sha256').distinct().where('organization_id', '=', organizationId).execute()) if (!(await blobExists(sha256))) missing.push(sha256);
  if (!missing.length) return;
  const dir = await mkdtemp(join(tmpdir(), 'restore-club-'));
  try {
    const path = (sha: string) => `./files/${sha.slice(0, 2)}/${sha}`;
    await writeFile(join(dir, 'list'), missing.map(path).join('\n') + '\n');
    const tar = spawn('tar', ['-xzf', '-', '-C', dir, '-T', join(dir, 'list')], { stdio: ['pipe', 'ignore', 'inherit'] });
    const closed = once(tar, 'close');
    // tar names what is wrong itself; a file it did not write is refused below.
    await pipeline(filesTar, tar.stdin).catch(() => undefined);
    await closed;
    for (const sha of missing) {
      const bytes = await readFile(join(dir, path(sha))).catch(() => null);
      if (!bytes || sha256Of(bytes) !== sha) throw refuse(`Die Datei ${sha} fehlt in der Sicherung oder ist beschädigt. Nichts wurde geändert.`);
      await putBlob(bytes);
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/**
 * Copies the rows `where` selects. Every value travels as text and is cast back to its column type, so microseconds,
 * bytes and JSON nulls survive; explicit column lists, because a migrated table and a new one may order them differently.
 */
async function copyRows(source: Db, tx: Db, table: string, where: RawBuilder<unknown>) {
  const cols = (await sql<{ c: string; type: string; identity: boolean }>`
    select attname as c, format_type(atttypid, atttypmod) as type, attidentity <> '' as identity from pg_attribute
    where attrelid = ${`public.${table}`}::regclass and attnum > 0 and not attisdropped and attgenerated = '' order by attnum`.execute(tx)).rows;
  const insert = sql`insert into ${sql.table(table)} (${sql.join(cols.map((k) => sql.ref(k.c)))}) overriding system value
    select ${sql.join(cols.map((k) => sql`r.${sql.ref(k.c)}::${sql.raw(k.type)}`))}`;
  const shape = sql.join(cols.map((k) => sql`${sql.ref(k.c)} text`));
  const merge = MERGE.has(table) ? sql`on conflict do nothing` : sql``;
  let n = 0;
  await source.transaction().execute(async (src) => {
    await sql`declare club_rows cursor for select ${sql.join(cols.map((k) => sql`${sql.ref(k.c)}::text as ${sql.ref(k.c)}`))} from ${sql.table(table)} where ${where}`.execute(src);
    for (;;) {
      const { rows } = await sql`fetch 100 from club_rows`.execute(src);
      if (!rows.length) break;
      const r = await sql`${insert} from json_to_recordset(${JSON.stringify(rows)}::json) as r(${shape}) ${merge}`.execute(tx);
      n += Number(r.numAffectedRows ?? 0);
    }
  });
  // Numbers the backup brought that this database has not handed out yet must not be handed out again.
  for (const { c } of cols.filter((k) => k.identity)) {
    await sql`select setval(s, m) from (select pg_get_serial_sequence(${`public.${table}`}, ${c})::regclass as s, (select max(${sql.ref(c)}) from ${sql.table(table)}) as m) x where m > coalesce(pg_sequence_last_value(s), 0)`.execute(tx);
  }
  return n;
}

/** Everything that opens a door today: access tokens and calendar links (by hash), passkeys and unused recovery codes (by id). */
async function validKeys(tx: Db, organizationId: string) {
  const users = sql`user_id in (select id from app_user where organization_id = ${organizationId})`;
  const r = await sql<{ h: string }>`
    select token_hash as h from api_token where organization_id = ${organizationId} and revoked_at is null
    union all select token_hash from personal_token where organization_id = ${organizationId} and revoked_at is null
    union all select token_hash from portal_calendar_token where organization_id = ${organizationId}
    union all select feed_token_hash from calendar where organization_id = ${organizationId} and feed_token_hash is not null
    union all select id::text from webauthn_credential where ${users}
    union all select id::text from totp_recovery_code where ${users} and used_at is null`.execute(tx);
  return r.rows.map((x) => x.h);
}

/** Invitations, password links and whatever was revoked, replaced or used up since the backup stay dead, and nothing that was waiting in the backup runs or is sent again. */
async function neutralise(tx: Db, organizationId: string, valid: string[]) {
  const mine = sql`organization_id = ${organizationId}`;
  const gone = sql`${mine} and token_hash <> all(${valid}::text[])`;
  await sql`update app_user set invite_token_hash = null, invite_expires_at = null, reset_token_hash = null, reset_expires_at = null where ${mine}`.execute(tx);
  await sql`update api_token set revoked_at = now() where ${gone} and revoked_at is null`.execute(tx);
  await sql`update personal_token set revoked_at = now() where ${gone} and revoked_at is null`.execute(tx);
  await sql`delete from portal_calendar_token where ${gone}`.execute(tx);
  await sql`update calendar set feed_token_hash = null where ${mine} and feed_token_hash <> all(${valid}::text[])`.execute(tx);
  const users = sql`user_id in (select id from app_user where ${mine})`;
  await sql`delete from totp_recovery_code where ${users} and id::text <> all(${valid}::text[])`.execute(tx);
  await sql`delete from webauthn_credential where ${users} and id::text <> all(${valid}::text[])`.execute(tx);
  await sql`update app_user u set passkey_count = (select count(*) from webauthn_credential where user_id = u.id) where ${mine}`.execute(tx);
  await sql`update delivery set status = 'skipped', error = ${NOT_RUN} where ${mine} and status in ('queued', 'sending')`.execute(tx);
  await sql`update message set status = 'sent', finished_at = now() where ${mine} and status = 'sending'`.execute(tx);
  await sql`update webhook_delivery set status = 'failed', error = ${NOT_RUN} where ${mine} and status in ('queued', 'sending')`.execute(tx);
  await sql`update job set status = 'failed', error = ${NOT_RUN}, finished_at = now() where ${mine} and status in ('queued', 'running')`.execute(tx);
  // Greetings kept from today may name a person the backup does not know.
  await sql`delete from greeting_sent g where ${mine} and not exists (select 1 from person p where p.id = g.person_id)`.execute(tx);
}
