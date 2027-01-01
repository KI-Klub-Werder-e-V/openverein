import { mkdir, open } from 'node:fs/promises';
import { join } from 'node:path';
import { sql } from 'kysely';
import { config } from './config.ts';
import { evictOrgKey } from './crypto.ts';
import type { Db } from './db.ts';
import { removeOrgFiles } from './files/store.ts';
import { notFound, Problem } from './http/problem.ts';

/** Two purges of one club never run at the same time (an export checks its snapshot instead). */
export const lockClub = (tx: Db, organizationId: string) => sql`select pg_advisory_xact_lock(hashtext(${`openverein:club:${organizationId}`}))`.execute(tx);

/**
 * Deletes a club with everything it owns when it leaves a managed installation (AVV section 6).
 * Runs through the SECURITY DEFINER database function `ov_purge_tenant(uuid)`, so NO database superuser
 * and NO `session_replication_role = replica` are needed. Immutable GoBD/audit triggers only allow DELETE
 * for that single organization inside the current transaction; `operator_event` is never deleted.
 * PostgreSQL verifies every foreign key (including cross-club references and external schemas) normally;
 * any dangling reference rolls the whole deletion back.
 * The deletion is written to the erasure log file (and synced) before anything is deleted, then to
 * `operator_event`, so restoring an older backup deletes the club again at start-up (`replayErasures`).
 * After commit, the club's cached DEK is evicted and its directory `FILES_DIR/<orgId>` is removed immediately.
 */
export async function purgeTenant(db: Db, organizationId: string, confirmHostname?: string) {
  let intent = false;
  const counts = await db.transaction().execute(async (tx) => {
    await lockClub(tx, organizationId);
    const o = await tx.selectFrom('organization').select(['id', 'hostname']).where('id', '=', organizationId).forUpdate().executeTakeFirst();
    if (!o) throw notFound('Verein');
    if (confirmHostname !== undefined && (!o.hostname || confirmHostname !== o.hostname)) throw new Problem(400, 'validation', 'Zur Bestätigung den Hostnamen des Vereins angeben.', undefined, { errors: [{ field: 'confirmHostname', message: 'Stimmt nicht mit dem Hostnamen überein.' }] });
    // The intent first: a crash or a full disk after the commit must not leave a deletion that a restore undoes.
    await recordPurgeFile(organizationId);
    intent = true;
    let deleted: Record<string, number>;
    try {
      const res = await sql<{ deleted: Record<string, number> }>`select public.ov_purge_tenant(${organizationId}::uuid) as deleted`.execute(tx);
      deleted = res.rows[0]?.deleted ?? {};
    } catch (err) {
      const pgErr = err as { code?: string; message?: string; constraint?: string; schema?: string; table?: string };
      if (pgErr.code === '23503') {
        const match = /^purge-dangling:([^.]+)\.([^:]+):(.+)$/.exec(pgErr.message ?? '');
        const schema = match?.[1] ?? pgErr.schema ?? 'public';
        const table = match?.[2] ?? pgErr.table ?? 'unknown';
        const constraint = match?.[3] ?? pgErr.constraint ?? 'foreign_key';
        throw new Problem(409, 'purge-dangling', `Löschen abgebrochen: Zeilen in ${schema}.${table} verweisen noch auf gelöschte Daten (${constraint}). Nichts wurde gelöscht.`);
      }
      throw err;
    }
    await tx.insertInto('operator_event').values({ action: 'tenant.purged', organization_id: organizationId, hostname: o.hostname, detail: JSON.stringify({ deleted }) }).execute();
    return deleted;
  }).catch(async (err: unknown) => {
    // Rolled back (the club is still there): the intent is withdrawn, so a restart does not try again.
    if (intent && (await db.selectFrom('organization').select('id').where('id', '=', organizationId).executeTakeFirst())) await recordPurgeFile(organizationId, false);
    throw err;
  });
  evictOrgKey(organizationId);
  await removeOrgFiles(organizationId);
  return counts;
}

/** The same file as person erasures: `ovctl restore` keeps it, and start-up replays it. */
export async function recordPurgeFile(organizationId: string, purge = true) {
  await mkdir(config.filesDir, { recursive: true });
  const f = await open(join(config.filesDir, 'erasure-log.jsonl'), 'a', 0o600);
  try {
    await f.appendFile(JSON.stringify({ o: organizationId, purge, at: new Date().toISOString() }) + '\n');
    await f.sync();
  } finally {
    await f.close();
  }
}
