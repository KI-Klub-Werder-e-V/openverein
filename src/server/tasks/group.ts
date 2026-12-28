import { sql, type RawBuilder } from 'kysely';
import type { Db } from '../db.ts';

/**
 * Whether an access counts as a member of a group today: the e-mail address of the access is the one of a person with a
 * current membership in the group. Access and member are not linked otherwise (the member view hints at an access the
 * same way), so a shared address counts for both people.
 */
export const accessInGroup = (userId: RawBuilder<unknown>, groupId: RawBuilder<unknown>, today: string) => sql<boolean>`exists (
  select 1 from group_membership gm
  join member m on m.id = gm.member_id
  join person p on p.id = m.person_id
  join app_user au on au.organization_id = p.organization_id and lower(au.email) = lower(trim(p.email))
  where gm.group_id = ${groupId} and au.id = ${userId}
    and m.status in ('active', 'future', 'resigned')
    and gm.valid_from <= ${today}::date and (gm.valid_to is null or gm.valid_to >= ${today}::date))`;

/** The active accesses that are responsible for a task given to this group. */
export const groupAccesses = (db: Db, organizationId: string, groupId: string, today: string) =>
  db.selectFrom('app_user as u').select(['u.id', 'u.name', 'u.email'])
    .where('u.organization_id', '=', organizationId).where('u.status', '=', 'active')
    .where(accessInGroup(sql.ref('u.id'), sql`${groupId}::uuid`, today)).orderBy('u.name').execute();
