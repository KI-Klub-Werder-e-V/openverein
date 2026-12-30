import { sql } from 'kysely';
import type { Db } from '../db.ts';
import { orgToday } from '../members/query.ts';
import { CONDITIONS, type ConditionKey, type Conditions } from '../../shared/mail.ts';
import { resolvePortalFeatures, type PortalFeature } from '../../shared/organization.ts';

/** Which portal function each condition of a mail text asks about. */
const FEATURE: Record<Exclude<ConditionKey, 'portal'>, PortalFeature> = {
  portal_daten: 'profile',
  portal_profil: 'profilePage',
  portal_bank: 'bank',
  portal_rechnungen: 'invoices',
  portal_mandat: 'mandate',
  portal_dokumente: 'documents',
  portal_auslagen: 'expenses',
  portal_termine: 'events',
  portal_agenten: 'agents',
  portal_kuendigen: 'resignation',
  portal_kontakt: 'contact',
  portal_verzeichnis: 'directory',
};

// The same memberships that open the portal (see portalUser): current ones only.
const CURRENT = ['active', 'future', 'resigned'] as const;

const fromFeatures = (features: Record<PortalFeature, boolean>): Conditions =>
  Object.fromEntries([['portal', true], ...Object.entries(FEATURE).map(([key, feature]) => [key, features[feature]])]) as Conditions;

/** What a sample recipient gets (preview without a member): the club's switches, no group rules. */
export async function exampleConditions(db: Db, organizationId: string): Promise<Conditions> {
  const org = await db.selectFrom('organization').select(['portal_features', 'profile_types']).where('id', '=', organizationId).executeTakeFirstOrThrow();
  return fromFeatures(resolvePortalFeatures(org.portal_features as Record<string, boolean>, [], org.profile_types.length > 0));
}

/**
 * The conditions of a mail text for whoever gets the mail at `email`. Only the recipient counts, not a household
 * around them: the address's own memberships decide (a function counts if one of them allows it); an address that only
 * pays for others gets the club's switches. An address that cannot sign in to the portal meets no condition.
 */
export async function conditionsForEmail(db: Db, organizationId: string, email: string | null | undefined): Promise<Conditions> {
  const lookup = await conditionsForEmails(db, organizationId, [email]);
  return lookup(email);
}

type Address = string | null | undefined;
const normalize = (email: Address) => email?.trim().toLowerCase() ?? '';

/** Resolve each address once, including household payers with no membership of their own. */
export async function conditionsForEmails(db: Db, organizationId: string, emails: Address[], date?: string) {
  const addresses = new Set(emails.map(normalize).filter(Boolean));
  const result = new Map<string, Conditions>();
  const lookup = (email: Address): Conditions => result.get(normalize(email)) ?? {};
  if (!addresses.size) return lookup;
  const members = await db.selectFrom('member')
    .innerJoin('person', 'person.id', 'member.person_id')
    .leftJoin('household', join => join.onRef('household.id', '=', 'member.household_id').on('household.organization_id', '=', organizationId))
    .leftJoin('person as payer', 'payer.id', 'household.payer_person_id')
    .select(['member.id as memberId', sql<string | null>`lower(person.email)`.as('email'), sql<string | null>`lower(payer.email)`.as('payer')])
    .where('member.organization_id', '=', organizationId)
    .where('member.status', 'in', [...CURRENT])
    .where(eb => eb.or([eb(sql`lower(person.email)`, 'in', [...addresses]), eb(sql`lower(payer.email)`, 'in', [...addresses])]))
    .execute();
  if (!members.length) return lookup;
  const org = await db.selectFrom('organization').select(['portal_features', 'profile_types']).where('id', '=', organizationId).executeTakeFirstOrThrow();
  const club = org.portal_features as Record<string, boolean>;
  const hasTypes = org.profile_types.length > 0;
  const defaults = fromFeatures(resolvePortalFeatures(club, [], hasTypes));
  for (const { payer } of members) if (payer && addresses.has(payer)) result.set(payer, defaults);
  const own = members.filter(m => m.email && addresses.has(m.email));
  if (!own.length) return lookup;
  const today = date ?? await orgToday(db, organizationId);
  const groups = await db.selectFrom('group_membership').innerJoin('club_group', 'club_group.id', 'group_membership.group_id')
    .select(['group_membership.member_id', 'club_group.portal_overrides'])
    .where('group_membership.member_id', 'in', own.map(m => m.memberId))
    .where('group_membership.valid_from', '<=', today)
    .where((eb) => eb.or([eb('group_membership.valid_to', 'is', null), eb('group_membership.valid_to', '>=', today)]))
    .where('club_group.archived_at', 'is', null)
    .execute();
  const groupsOf = Map.groupBy(groups, g => g.member_id);
  for (const [email, rows] of Map.groupBy(own, m => m.email!)) {
    const resolved = rows.map(({ memberId }) => resolvePortalFeatures(club,
      (groupsOf.get(memberId) ?? []).map(g => g.portal_overrides as Record<string, string>), hasTypes));
    const any = (feature: PortalFeature) => resolved.some(r => r[feature]);
    result.set(email, Object.fromEntries([['portal', true], ...Object.entries(FEATURE).map(([key, feature]) => [key, any(feature)])]));
  }
  return lookup;
}

export const CONDITION_KEYS = Object.keys(CONDITIONS) as ConditionKey[];
