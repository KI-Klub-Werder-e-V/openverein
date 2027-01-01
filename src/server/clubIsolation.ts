import { sql } from 'kysely';
import { CHILDREN } from './exports/full.ts';
import type { Db } from './db.ts';
import { MIGRATIONS_TABLE } from './migrate.ts';
import { USER_CHILDREN } from './tenantPurge.ts';

export const CLUB_ROLE = 'openverein_club';
/** Tables of the installation: no request on behalf of a club may touch them (it may read the migration names). */
const CLOSED = new Set([MIGRATIONS_TABLE, 'instance_setting', 'operator_event']);
/** Counters under a keyed hash that say nothing about a club or a person: open to every request. */
const SHARED = new Set(['portal_verify_failure']);

/** The row condition of a table, or null when it belongs to no club. */
function conditionFor(table: string, columns: string[]) {
  if (CLOSED.has(table)) return null;
  if (SHARED.has(table)) return 'true';
  const own = `(select nullif(current_setting('app.club', true), '')::uuid)`;
  if (table === 'organization') return `id = ${own}`;
  if (columns.includes('organization_id')) return `organization_id = ${own}`;
  // The parent has its own policy, so "the parent row is visible" means "it is this club's".
  const child = CHILDREN[table];
  if (child) return `exists (select 1 from "${child.parent}" p where p.id = "${table}"."${child.key}")`;
  // A passkey sign-in starts before the person is known; such a challenge names nobody.
  if (table === 'webauthn_challenge') return `user_id is null or exists (select 1 from app_user u where u.id = user_id)`;
  if (USER_CHILDREN.includes(table)) return `exists (select 1 from app_user u where u.id = "${table}".user_id)`;
  return null;
}

/**
 * Several clubs on one installation: PostgreSQL itself keeps them apart (row-level security), whatever a query
 * forgets to filter. Derived from the schema at every start, so new tables are covered; a table that belongs to no
 * club is closed to requests. Only changes what differs: an older instance may still be serving during a deploy.
 * Returns the closed tables.
 */
export async function enforceClubIsolation(db: Db) {
  return db.transaction().execute(async (tx) => {
    await sql`select pg_advisory_xact_lock(hashtext('openverein:club-isolation'))`.execute(tx);
    const su = await sql<{ ok: boolean }>`select rolsuper as ok from pg_roles where rolname = current_user`.execute(tx);
    if (!su.rows[0]?.ok) throw new Error('MULTI_TENANT=true braucht eine Datenbankverbindung mit Superuser-Rechten (wie in der mitgelieferten Docker-Installation), damit die Datenbank die Vereine trennt.');
    // Roles belong to the whole server, so another database on it may create this one at the same moment.
    await sql.raw(`do $$ begin create role ${CLUB_ROLE} nologin; exception when duplicate_object or unique_violation then null; end $$`).execute(tx);
    const role = await sql<{ ok: boolean }>`select not (rolsuper or rolbypassrls) as ok from pg_roles where rolname = ${CLUB_ROLE}`.execute(tx);
    if (!role.rows[0]?.ok) throw new Error(`Die Datenbankrolle ${CLUB_ROLE} darf die Trennung der Vereine umgehen (SUPERUSER oder BYPASSRLS). Nimm ihr diese Rechte.`);
    await sql.raw(`grant usage on schema public to ${CLUB_ROLE}`).execute(tx);
    await sql.raw(`grant usage, select on all sequences in schema public to ${CLUB_ROLE}`).execute(tx);
    const tables = await sql<{ name: string; columns: string[]; rls: boolean; current: string | null }>`
      select c.relname as name, c.relrowsecurity as rls,
        array(select a.attname::text from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped) as columns,
        (select obj_description(p.oid, 'pg_policy') from pg_policy p where p.polrelid = c.oid and p.polname = ${CLUB_ROLE}) as current
      from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') order by 1`.execute(tx);
    const closed: string[] = [];
    for (const t of tables.rows) {
      const name = `"${t.name}"`;
      const condition = conditionFor(t.name, t.columns);
      if (!condition) {
        closed.push(t.name);
        await sql.raw(`revoke all on ${name} from ${CLUB_ROLE}`).execute(tx);
        // Only migration names, which are public; a club's export states its database version.
        if (t.name === MIGRATIONS_TABLE) await sql.raw(`grant select on ${name} to ${CLUB_ROLE}`).execute(tx);
        continue;
      }
      await sql.raw(`grant select, insert, update, delete on ${name} to ${CLUB_ROLE}`).execute(tx);
      if (t.rls && t.current === condition) continue;
      await sql.raw(`alter table ${name} enable row level security`).execute(tx);
      await sql.raw(`drop policy if exists ${CLUB_ROLE} on ${name}`).execute(tx);
      await sql.raw(`create policy ${CLUB_ROLE} on ${name} to ${CLUB_ROLE} using (${condition}) with check (${condition})`).execute(tx);
      await sql.raw(`comment on policy ${CLUB_ROLE} on ${name} is '${condition.replaceAll("'", "''")}'`).execute(tx);
    }
    return closed;
  });
}
