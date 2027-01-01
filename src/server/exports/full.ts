import { chmod, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sql } from 'kysely';
import { decrypt, decryptBytes, ensureOrgKeyLoaded, type OrgKey } from '../crypto.ts';
import { config } from '../config.ts';
import type { Db } from '../db.ts';
import { hashFile, resolveBlobPath } from '../files/store.ts';
import { MIGRATIONS_TABLE } from '../migrate.ts';
import { Problem } from '../http/problem.ts';
import { ZipFileWriter } from './zip.ts';
import { csvCell } from '../../shared/csv.ts';

/** Bumped whenever the shape of the export changes; documented in docs/export-schema.md. */
export const EXPORT_SCHEMA_VERSION = '2';

/** Sign-in secrets and live sessions never leave the instance. */
const SKIP_TABLES = new Set(['session', 'portal_session', 'portal_calendar_token', 'login_code', 'portal_verify_failure', 'totp_recovery_code', 'webauthn_credential', 'webauthn_challenge', 'idempotency_key', 'instance_setting', 'operator_event', 'personal_token', 'agent_call', 'oauth_code', 'ov_active_purge', MIGRATIONS_TABLE]);
/** Credentials, tokens, wrapped DEKs and keyed hashes are dropped; they are useless elsewhere and dangerous in a file. */
const DROP_COLUMN = /^(password_hash|invite_token_hash|reset_token_hash|token_hash|feed_token_hash|token_mac|code_hash|email_hash|iban_hash|counterparty_iban_hash|totp_secret_encrypted|totp_pending_secret_encrypted|totp_last_step|secret_encrypted|oidc_client_secret_encrypted|paypal_client_secret_encrypted|data_key_encrypted)$/;
/** Tables without organization_id, exported through their parent. */
export const CHILDREN: Record<string, { parent: string; key: string }> = {
  receipt_line: { parent: 'receipt', key: 'receipt_id' },
  donation_receipt_item: { parent: 'donation_receipt', key: 'receipt_id' },
  datev_export_entry: { parent: 'datev_export', key: 'export_id' },
  household_rule: { parent: 'household', key: 'household_id' },
  assembly_item: { parent: 'assembly', key: 'assembly_id' },
  assembly_attendance: { parent: 'assembly', key: 'assembly_id' },
  poll_vote: { parent: 'poll', key: 'poll_id' },
  // Skipped in the export, but kept here for reference.
  agent_call: { parent: 'personal_token', key: 'token_id' },
  member_profile_link: { parent: 'member_profile', key: 'profile_id' },
};

export interface FullExportManifest {
  schemaVersion: string;
  exportedAt: string;
  organizationId: string;
  databaseVersion: string | null;
  counts: Record<string, number>;
  missingFiles: string[];
  corruptFiles: string[];
  undecryptable: Record<string, number>;
  files: Record<string, string>;
}

export interface FullExportFileResult {
  path: string;
  sizeBytes: number;
  sha256: string;
  manifest: FullExportManifest;
  cleanup: () => Promise<void>;
}

/**
 * Plain values for JSON: dates as ISO strings, bytes as base64, encrypted columns decrypted under their plain name.
 * Values that cannot be decrypted are counted (manifest `undecryptable`), never silently dropped.
 */
function clean(table: string, row: Record<string, unknown>, failed: Record<string, number>, orgKey: OrgKey) {
  const tryDecrypt = (column: string, v: unknown) => {
    if (typeof v !== 'string' || !v) return null;
    try {
      return decrypt(v, orgKey);
    } catch {
      failed[`${table}.${column}`] = (failed[`${table}.${column}`] ?? 0) + 1;
      return null;
    }
  };
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (DROP_COLUMN.test(k)) continue;
    // The board sees only the counts of a poll: the export does not say who answered what either.
    if (table === 'poll_vote' && k === 'member_id') continue;
    if (k.endsWith('_encrypted')) {
      out[k.slice(0, -'_encrypted'.length)] = tryDecrypt(k, v);
      continue;
    }
    // Bank changes from the portal keep both values encrypted in the generic value columns.
    if (table === 'change_request' && row.field === 'iban' && (k === 'old_value' || k === 'new_value') && typeof v === 'string' && /^v[12]:/.test(v)) {
      out[k] = tryDecrypt(k, v);
      continue;
    }
    // The issued XRechnung is stored encrypted without the `_encrypted` suffix: exported as the readable XML.
    if (table === 'invoice_einvoice' && k === 'xml' && Buffer.isBuffer(v)) {
      try {
        out[k] = decryptBytes(v, orgKey).toString('utf8');
      } catch {
        failed[`${table}.${k}`] = (failed[`${table}.${k}`] ?? 0) + 1;
        out[k] = null;
      }
      continue;
    }
    out[k] = v instanceof Date ? v.toISOString() : Buffer.isBuffer(v) ? { base64: v.toString('base64') } : v;
  }
  return out;
}

/**
 * Everything of one club streamed directly into a temporary ZIP file on disk (constant RAM for stored blobs):
 * per table `data/<table>.jsonl` and `data/<table>.csv`, stored files under `files/<sha256>`, and `manifest.json`
 * with schema version, counts and the SHA-256 of every other file. Caller MUST invoke `cleanup()`.
 */
export async function buildFullExportToFile(
  db: Db,
  organizationId: string,
  onProgress?: (share: number) => Promise<void>,
): Promise<FullExportFileResult> {
  // Load/initialize the club's DEK BEFORE opening the read-only snapshot transaction.
  const orgKey = await ensureOrgKeyLoaded(db, organizationId);
  const tempDir = await mkdtemp(join(tmpdir(), 'ov-export-'));
  await chmod(tempDir, 0o700);
  const zipPath = join(tempDir, 'export.zip');
  const cleanup = () => rm(tempDir, { recursive: true, force: true });
  const writer = new ZipFileWriter(zipPath, tempDir);
  try {
    // One consistent snapshot: no invoice lines without their invoice because something was booked meanwhile.
    const manifest = await db
      .transaction()
      .setIsolationLevel('repeatable read')
      .setAccessMode('read only')
      .execute((tx) => build(tx, organizationId, orgKey, writer, onProgress));
    await writer.finalize();
    const { sha256, sizeBytes } = await hashFile(zipPath);
    return { path: zipPath, sizeBytes, sha256, manifest, cleanup };
  } catch (err) {
    await writer.abort();
    await cleanup();
    throw err;
  }
}

/** Convenience wrapper that returns the finished ZIP as a Buffer (small exports / direct callers). */
export async function buildFullExport(db: Db, organizationId: string, onProgress?: (share: number) => Promise<void>) {
  const exp = await buildFullExportToFile(db, organizationId, onProgress);
  try {
    return { file: await readFile(exp.path), manifest: exp.manifest };
  } finally {
    await exp.cleanup();
  }
}

async function build(
  db: Db,
  organizationId: string,
  orgKey: OrgKey,
  writer: ZipFileWriter,
  onProgress?: (share: number) => Promise<void>,
): Promise<FullExportManifest> {
  const stored = await sql<{ mb: number }>`select coalesce(sum(size_bytes), 0)::float8 / 1048576 as mb from (select distinct on (sha256) size_bytes from file where organization_id = ${organizationId} and purpose <> 'export') f`.execute(db);
  if (stored.rows[0]!.mb > config.fullExportMaxMb) throw new Problem(413, 'too-large', `Der Export ist für diese Version zu groß (über ${config.fullExportMaxMb} MB an Dateien).`);
  const columnsOf = new Map<string, string[]>();
  for (const c of (await sql<{ t: string; c: string }>`select table_name as t, column_name as c from information_schema.columns where table_schema = 'public' order by ordinal_position`.execute(db)).rows) columnsOf.set(c.t, [...(columnsOf.get(c.t) ?? []), c.c]);
  const failed: Record<string, number> = {};
  const tables = (await sql<{ t: string; has_org: boolean }>`
    select t.table_name as t, exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = t.table_name and c.column_name = 'organization_id') as has_org
    from information_schema.tables t where t.table_schema = 'public' and t.table_type = 'BASE TABLE' order by 1`.execute(db)).rows;
  const counts: Record<string, number> = {};
  const fileHashes: Record<string, string> = {};
  for (const [i, { t, has_org }] of tables.entries()) {
    if (SKIP_TABLES.has(t)) continue;
    if (i % 8 === 0) await onProgress?.((i / tables.length) * 0.8);
    let rows: Record<string, unknown>[];
    if (t === 'organization') rows = (await sql<Record<string, unknown>>`select * from organization where id = ${organizationId}`.execute(db)).rows;
    else if (has_org) rows = (await sql<Record<string, unknown>>`select * from ${sql.table(t)} where organization_id = ${organizationId} order by 1`.execute(db)).rows;
    else if (CHILDREN[t]) {
      const { parent, key } = CHILDREN[t];
      rows = (await sql<Record<string, unknown>>`select c.* from ${sql.table(t)} c join ${sql.table(parent)} p on p.id = c.${sql.ref(key)} where p.organization_id = ${organizationId}`.execute(db)).rows;
    } else throw new Error(`full export: table ${t} has no organization_id and no parent; add it to CHILDREN or SKIP_TABLES`);
    const cleaned = rows.map((r) => clean(t, r, failed, orgKey));
    counts[t] = cleaned.length;
    // Header from the schema, so empty tables still say what they would hold.
    const columns = (columnsOf.get(t) ?? []).filter((c) => !DROP_COLUMN.test(c)).map((c) => (c.endsWith('_encrypted') ? c.slice(0, -'_encrypted'.length) : c));
    const jsonlName = `data/${t}.jsonl`;
    fileHashes[jsonlName] = (await writer.addBuffer(jsonlName, Buffer.from(cleaned.map((r) => JSON.stringify(r)).join('\n') + (cleaned.length ? '\n' : ''), 'utf8'))).sha256;
    // CSV for spreadsheets: same rows, bytes left out (they are in the JSONL).
    const csvCols = columns.filter((c) => !cleaned.some((r) => r[c] && typeof r[c] === 'object' && 'base64' in (r[c] as object)));
    const csvName = `data/${t}.csv`;
    fileHashes[csvName] = (await writer.addBuffer(csvName, Buffer.from('﻿' + [csvCols.join(';'), ...cleaned.map((r) => csvCols.map((c) => csvCell(r[c])).join(';'))].join('\r\n') + '\r\n', 'utf8'))).sha256;
  }
  // Stored files once per content hash, streamed directly from disk; missing or corrupt blobs are listed, not fatal.
  const blobs = await db.selectFrom('file').select('sha256').distinct().where('organization_id', '=', organizationId).where('purpose', '<>', 'export').execute();
  const missing: string[] = [];
  const corrupt: string[] = [];
  await onProgress?.(0.8);
  for (const { sha256 } of blobs) {
    try {
      const blobPath = await resolveBlobPath(organizationId, sha256);
      const entryName = `files/${sha256}`;
      fileHashes[entryName] = (await writer.addFile(entryName, blobPath, sha256)).sha256;
    } catch (err) {
      if (err instanceof Problem && err.type === 'file-missing') missing.push(sha256);
      else if (err instanceof Problem && err.type === 'integrity') corrupt.push(sha256);
      else throw err;
    }
  }
  const last = (await sql<{ name: string }>`select name from ${sql.table(MIGRATIONS_TABLE)} order by name desc limit 1`.execute(db)).rows[0]?.name ?? null;
  const manifest: FullExportManifest = {
    schemaVersion: EXPORT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    organizationId,
    databaseVersion: last,
    counts,
    missingFiles: missing,
    corruptFiles: corrupt,
    undecryptable: failed,
    files: fileHashes,
  };
  await writer.addBuffer('manifest.json', Buffer.from(JSON.stringify(manifest, null, 2), 'utf8'));
  return manifest;
}
