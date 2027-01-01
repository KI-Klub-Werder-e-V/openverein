import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, readdir, readFile, rename, rm, rmdir, stat, utimes, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { sql } from 'kysely';
import { config } from '../config.ts';
import { audit } from '../audit.ts';
import type { Db } from '../db.ts';
import { orgToday } from '../members/query.ts';
import { deleteChain, deletionBlocker, lockChain } from './chain.ts';
import { Problem } from '../http/problem.ts';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PREFIX_RE = /^[0-9a-f]{2}$/;
const SHA_RE = /^[0-9a-f]{64}$/;

function assertOrgId(organizationId: string) {
  if (!UUID_RE.test(organizationId)) throw new Error(`invalid organizationId for blob storage: ${organizationId}`);
}

const orgDirOf = (organizationId: string) => join(config.filesDir, organizationId);
const orgPathOf = (organizationId: string, sha: string) => join(config.filesDir, organizationId, sha.slice(0, 2), sha);
const legacyPathOf = (sha: string) => join(config.filesDir, sha.slice(0, 2), sha);

export const sha256Of = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');

/** Computes SHA-256 and byte size of a file on disk via streaming. */
export async function hashFile(filePath: string): Promise<{ sha256: string; sizeBytes: number }> {
  const hash = createHash('sha256');
  let sizeBytes = 0;
  for await (const chunk of createReadStream(filePath)) {
    const b = chunk as Buffer;
    hash.update(b);
    sizeBytes += b.length;
  }
  return { sha256: hash.digest('hex'), sizeBytes };
}

/** Stores bytes under `FILES_DIR/<orgId>/<sha[:2]>/<sha>`; identical bytes within a club are written once. */
export async function putBlob(organizationId: string, bytes: Buffer) {
  assertOrgId(organizationId);
  const sha = sha256Of(bytes);
  const target = orgPathOf(organizationId, sha);
  try {
    await stat(target);
    // Refresh the age so the sweep never removes a blob a running upload is about to reference.
    await utimes(target, new Date(), new Date());
  } catch {
    await mkdir(join(orgDirOf(organizationId), sha.slice(0, 2)), { recursive: true });
    const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(tmp, bytes);
    await rename(tmp, target);
  }
  return sha;
}

/** Streams a temp file into `FILES_DIR/<orgId>/<sha[:2]>/<sha>` without loading it into memory. */
export async function putBlobFromFile(organizationId: string, sourcePath: string): Promise<{ sha256: string; sizeBytes: number }> {
  assertOrgId(organizationId);
  const { sha256, sizeBytes } = await hashFile(sourcePath);
  const target = orgPathOf(organizationId, sha256);
  try {
    await stat(target);
    await utimes(target, new Date(), new Date());
  } catch {
    await mkdir(join(orgDirOf(organizationId), sha256.slice(0, 2)), { recursive: true });
    const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
    try {
      await rename(sourcePath, tmp);
    } catch (err) {
      // Cross-device rename fallback (e.g. /tmp on tmpfs, FILES_DIR on another mount).
      if ((err as NodeJS.ErrnoException).code === 'EXDEV') {
        const { copyFile } = await import('node:fs/promises');
        await copyFile(sourcePath, tmp);
        await rm(sourcePath, { force: true });
      } else {
        throw err;
      }
    }
    await rename(tmp, target);
  }
  return { sha256, sizeBytes };
}

/** Resolves a blob path: checks the club's own directory first, then falls back to the legacy global layout. */
export async function resolveBlobPath(organizationId: string, sha: string): Promise<string> {
  assertOrgId(organizationId);
  if (!SHA_RE.test(sha)) throw new Problem(410, 'file-missing', 'Die Datei ist nicht mehr im Speicher.');
  const orgTarget = orgPathOf(organizationId, sha);
  try {
    await stat(orgTarget);
    return orgTarget;
  } catch {
    const legacyTarget = legacyPathOf(sha);
    try {
      await stat(legacyTarget);
      return legacyTarget;
    } catch {
      throw new Problem(410, 'file-missing', 'Die Datei ist nicht mehr im Speicher.');
    }
  }
}

/** Reads bytes back (org dir first, legacy fallback) and refuses them when they no longer match their hash. */
export async function getBlob(organizationId: string, sha: string) {
  const path = await resolveBlobPath(organizationId, sha);
  const bytes = await readFile(path).catch(() => {
    throw new Problem(410, 'file-missing', 'Die Datei ist nicht mehr im Speicher.');
  });
  if (sha256Of(bytes) !== sha) throw new Problem(500, 'integrity', 'Die gespeicherte Datei ist beschädigt (Prüfsumme stimmt nicht).');
  return bytes;
}

/** Immediately removes a purged club's entire file directory. */
export async function removeOrgFiles(organizationId: string) {
  assertOrgId(organizationId);
  await rm(orgDirOf(organizationId), { recursive: true, force: true });
}

/** A replaced or removed photo or logo goes, unless something keeps it (legal hold); says whether it went. */
export async function dropFile(tx: Db, fileId: string) {
  const chain = await lockChain(tx, fileId);
  if (!chain || deletionBlocker(chain, await orgToday(tx, chain[0]!.organization_id))) return false;
  await deleteChain(tx, chain);
  return true;
}

/**
 * Deletes temporary documents after 7 days (whole chains, never under hold or retention), then removes blobs no
 * file row points to. Blobs younger than an hour are kept, so an upload whose transaction has not committed yet is
 * never swept: bytes only go once the deleting transaction has committed. One sweep at a time per database.
 */
export async function sweepFiles(db: Db) {
  return db.connection().execute(async (conn) => {
    const lock = await sql<{ ok: boolean }>`select pg_try_advisory_lock(hashtext('openverein:file-sweep')) as ok`.execute(conn);
    if (!lock.rows[0]?.ok) return 0;
    try {
      await expireTemporary(conn);
      return await removeOrphans(conn);
    } finally {
      await sql`select pg_advisory_unlock(hashtext('openverein:file-sweep'))`.execute(conn);
    }
  });
}

async function expireTemporary(db: Db) {
  const cutoff = new Date(Date.now() - 7 * 86_400_000);
  const heads = await db.selectFrom('file').select(['id', 'organization_id']).where('retention_class', '=', 'temporary').where('superseded_at', 'is', null).where('temporary_since', '<', cutoff).execute();
  for (const h of heads) {
    await db.transaction().execute(async (tx) => {
      const chain = await lockChain(tx, h.id);
      if (!chain || deletionBlocker(chain, await orgToday(tx, h.organization_id))) return;
      // Kept meanwhile (another retention class, a new upload period): the locked row decides, not the list above.
      const head = chain[0]!;
      if (head.retention_class !== 'temporary' || !head.temporary_since || new Date(head.temporary_since) >= cutoff) return;
      await deleteChain(tx, chain);
      await audit(tx, h.organization_id, null, { action: 'file.expired', entityType: 'file', entityId: h.id, diff: { name: [chain[0]!.name, null] } });
    });
  }
}

async function sweepPrefixDir(db: Db, prefixDir: string, organizationId: string | null, hourAgo: number): Promise<number> {
  const names = await readdir(prefixDir).catch(() => [] as string[]);
  let removed = 0;
  // Leftovers of crashed uploads.
  for (const n of names.filter((x) => x.endsWith('.tmp'))) {
    const p = join(prefixDir, n);
    const age = (await stat(p).catch(() => null))?.mtimeMs;
    if (age !== undefined && age < hourAgo) await rm(p, { force: true });
  }
  const blobs = names.filter((n) => SHA_RE.test(n));
  if (blobs.length) {
    const q = db.selectFrom('file').select('sha256').distinct().where('sha256', 'in', blobs);
    const used = new Set((await (organizationId ? q.where('organization_id', '=', organizationId) : q).execute()).map((r) => r.sha256));
    for (const n of blobs) {
      if (used.has(n)) continue;
      const p = join(prefixDir, n);
      const st = await stat(p).catch(() => null);
      if (!st || st.mtimeMs > hourAgo) continue;
      // Move aside first, then look again: an upload of the same bytes in between gets its blob back.
      const trash = `${p}.trash`;
      if (!(await rename(p, trash).then(() => true, () => false))) continue;
      const againQ = db.selectFrom('file').select('id').where('sha256', '=', n);
      const again = await (organizationId ? againQ.where('organization_id', '=', organizationId) : againQ).executeTakeFirst();
      if (again) await rename(trash, p);
      else {
        await rm(trash, { force: true });
        removed++;
      }
    }
  }
  // Remove empty prefix directories.
  const left = await readdir(prefixDir).catch(() => null);
  if (left && left.length === 0) await rmdir(prefixDir).catch(() => undefined);
  return removed;
}

async function removeOrphans(db: Db) {
  const entries = await readdir(config.filesDir).catch(() => [] as string[]);
  const hourAgo = Date.now() - 3_600_000;
  let removed = 0;
  for (const entry of entries) {
    if (UUID_RE.test(entry)) {
      const orgDir = join(config.filesDir, entry);
      const prefixes = await readdir(orgDir).catch(() => [] as string[]);
      for (const prefix of prefixes) {
        if (!PREFIX_RE.test(prefix)) continue;
        removed += await sweepPrefixDir(db, join(orgDir, prefix), entry, hourAgo);
      }
      const left = await readdir(orgDir).catch(() => null);
      if (left && left.length === 0) await rmdir(orgDir).catch(() => undefined);
    } else if (PREFIX_RE.test(entry)) {
      // Legacy global layout (<filesDir>/<sha[:2]>/<sha>).
      removed += await sweepPrefixDir(db, join(config.filesDir, entry), null, hourAgo);
    }
  }
  return removed;
}
