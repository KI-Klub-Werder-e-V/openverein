import { sql } from 'kysely';
import { dataKeyCheck, decrypt, decryptBytes, ensureOrgKeyLoaded, unwrapOrgKey } from './crypto.ts';
import type { Db } from './db.ts';

const WRONG_KEY = 'DATA_KEY passt nicht zu dieser Datenbank. Setze den DATA_KEY, mit dem sie angelegt wurde (siehe docs/operations.md).';

/**
 * Stops the start when DATA_KEY is not the key this database was written with (a restore with the wrong key,
 * a lost .env): otherwise bank details would be unreadable and new ones written with a second key.
 * A database without a fingerprint yet (new, or from before the check existed) gets one only after one stored
 * value of every encrypted column decrypts with this key; a wrong key is never blessed.
 */
export async function verifyDataKey(db: Db): Promise<'stored' | 'ok'> {
  const check = dataKeyCheck();
  const row = await db.selectFrom('instance_setting').select('value').where('key', '=', 'data_key_check').executeTakeFirst();
  if (!row) {
    await assertExistingDataDecrypts(db);
    await db.insertInto('instance_setting').values({ key: 'data_key_check', value: check }).onConflict((oc) => oc.doNothing()).execute();
    // Two instances starting at once: whoever stored first wins, and the other must agree.
    const stored = await db.selectFrom('instance_setting').select('value').where('key', '=', 'data_key_check').executeTakeFirstOrThrow();
    if (stored.value !== check) throw new Error(WRONG_KEY);
    return 'stored';
  }
  if (row.value !== check) throw new Error(WRONG_KEY);
  return 'ok';
}

async function assertExistingDataDecrypts(db: Db) {
  // Check wrapped per-org DEKs first so any wrong master DATA_KEY fails cleanly.
  const orgKeys = (await sql<{ data_key_encrypted: string }>`select data_key_encrypted from organization where data_key_encrypted is not null`.execute(db)).rows;
  for (const row of orgKeys) {
    try {
      unwrapOrgKey(row.data_key_encrypted);
    } catch {
      throw new Error(`${WRONG_KEY} (organization.data_key_encrypted lässt sich nicht entschlüsseln)`);
    }
  }
  // Columns named *_encrypted, plus the issued XRechnung (encrypted bytes without the suffix).
  const cols = (await sql<{ t: string; c: string; bytes: boolean; has_org: boolean }>`
    select c.table_name as t, c.column_name as c, c.data_type = 'bytea' as bytes,
      exists (select 1 from information_schema.columns oc where oc.table_schema = 'public' and oc.table_name = c.table_name and oc.column_name = 'organization_id') as has_org
    from information_schema.columns c
    where c.table_schema = 'public' and c.column_name <> 'data_key_encrypted'
      and (c.column_name like '%\_encrypted' or (c.table_name = 'invoice_einvoice' and c.column_name = 'xml'))`.execute(db)).rows;
  for (const { t, c, bytes, has_org } of cols) {
    const q = t === 'organization'
      ? sql<{ v: string | Buffer; org_id: string }>`select ${sql.ref(c)} as v, id as org_id from ${sql.table(t)} where ${sql.ref(c)} is not null limit 1`
      : has_org
        ? sql<{ v: string | Buffer; org_id: string }>`select ${sql.ref(c)} as v, organization_id as org_id from ${sql.table(t)} where ${sql.ref(c)} is not null limit 1`
        : sql<{ v: string | Buffer; org_id: string | null }>`select ${sql.ref(c)} as v, null::uuid as org_id from ${sql.table(t)} where ${sql.ref(c)} is not null limit 1`;
    const row = (await q.execute(db)).rows[0];
    if (!row || row.v === undefined) continue;
    try {
      const orgKey = row.org_id ? await ensureOrgKeyLoaded(db, row.org_id) : undefined;
      if (bytes) decryptBytes(row.v as Buffer, orgKey);
      else if (row.v !== '') decrypt(row.v as string, orgKey);
    } catch {
      throw new Error(`${WRONG_KEY} (${t}.${c} lässt sich nicht entschlüsseln)`);
    }
  }
}
