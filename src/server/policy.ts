import { config } from './config.ts';
import type { Db, Level } from './db.ts';
import { forbidden, Problem } from './http/problem.ts';

export const MODULES = ['members', 'groups', 'fees', 'invoices', 'sepa', 'banking', 'ledger', 'donations', 'communication', 'documents', 'events', 'settings', 'audit', 'imports', 'api', 'proofs'] as const;
export type Module = (typeof MODULES)[number];

/** Fields a role can hide. Restricted fields are left out of API responses, exports and search. */
export const RESTRICTABLE_FIELDS = ['iban', 'note', 'birth_date', 'email', 'phone', 'gender'] as const;

export interface Grant {
  roleId: string;
  roleName: string;
  permissions: Partial<Record<Module, Level>>;
  restricted: string[];
  /** null = whole organisation, otherwise the group ids the grant is limited to */
  scope: string[] | null;
  builtinKey?: string | null;
}

export interface Actor {
  kind: 'user' | 'token';
  /** user id or token id */
  id: string;
  /** set for users, null for API tokens (audit_event.actor_user_id) */
  userId: string | null;
  name: string;
  organizationId: string;
  grants: Grant[];
  /** 'token': a personal access token acting as this user (an agent): no step-up, no account security, keys or accesses. */
  via?: 'token';
  /** the personal token's id when via = 'token' (jobs keep its narrowed rights) */
  tokenId?: string;
  /** Second factor of a signed-in user (absent for API tokens). */
  mfa?: { required: boolean; enrolled: boolean; at: Date | null; oidc?: boolean };
}

/** Modules whose data or writes need the second factor (spec auth: finance roles). */
export const FINANCE_MODULES: Module[] = ['fees', 'invoices', 'sepa', 'banking', 'ledger', 'donations'];
const MFA_ROLES = ['tax_adviser', 'cash_auditor', 'board'];

/** Whether these grants oblige the user to use TOTP: write access to finance, or the tax-adviser / cash-auditor / board roles. */
export const mfaRequired = (grants: Grant[]) => grants.some((g) => MFA_ROLES.includes(g.builtinKey ?? '') || FINANCE_MODULES.some((m) => g.permissions[m] === 'write'));

const STEP_UP_MS = config.stepUpMinutes * 60_000;
/**
 * Critical actions need a TOTP confirmation from the last step-up window (default ten minutes). API tokens are exempt:
 * they carry no second factor and are themselves created under step-up.
 */
export function requireStepUp(actor: Actor) {
  if (!actor.mfa) return;
  if (!actor.mfa.enrolled) throw new Problem(403, 'totp-required', 'Dafür brauchst Du die Anmeldung mit zweitem Faktor.', 'Richte sie unter Einstellungen → Sicherheit ein.');
  if (!actor.mfa.at || Date.now() - actor.mfa.at.getTime() > STEP_UP_MS) {
    const windowText = config.stepUpMinutes === 1 ? 'eine Minute' : `${config.stepUpMinutes} Minuten`;
    throw new Problem(403, 'step-up-required', actor.mfa.oidc ? 'Bitte melde Dich kurz neu beim Vereins-Konto an.' : 'Bitte bestätige mit Deinem Code aus der Authenticator-App.', `Für diese Aktion muss die letzte Bestätigung jünger als ${windowText} sein.`, actor.mfa.oidc ? { via: 'oidc' } : undefined);
  }
}

const rank: Record<Level, number> = { none: 0, read: 1, write: 2 };

export function level(actor: Actor, module: Module): Level {
  let best: Level = 'none';
  for (const g of actor.grants) {
    const l = g.permissions[module] ?? 'none';
    if (rank[l] > rank[best]) best = l;
  }
  return best;
}

export const can = (actor: Actor, module: Module, need: Exclude<Level, 'none'>) => rank[level(actor, module)] >= rank[need];

export function requirePermission(actor: Actor, module: Module, need: Exclude<Level, 'none'>) {
  if (!can(actor, module, need)) throw forbidden(`${module}:${need}`);
  // Checked on every request, not only at sign-in: finance data stays closed until TOTP is set up.
  if (actor.mfa?.required && !actor.mfa.enrolled && FINANCE_MODULES.includes(module)) {
    throw new Problem(403, 'totp-required', 'Richte zuerst die Anmeldung mit zweitem Faktor ein.', 'Für Finanzdaten ist sie Pflicht (Einstellungen → Sicherheit).');
  }
}

/** Modules whose data belongs to the whole club (books, bank): a grant limited to groups is not enough. */
export function requireClubWide(actor: Actor, module: Module, need: Exclude<Level, 'none'>) {
  requirePermission(actor, module, need);
  if (scopeOf(actor, module, need) !== null) throw new Problem(403, 'forbidden', 'Dafür fehlt Dir die Berechtigung.', undefined, { permission: `${module}:${need} (ganzer Verein)` });
}

/** Group scope for a module at a level: null means unrestricted. An unscoped grant wins over scoped ones. */
export function scopeOf(actor: Actor, module: Module, need: Exclude<Level, 'none'>): string[] | null {
  const groups = new Set<string>();
  for (const g of actor.grants) {
    if (rank[g.permissions[module] ?? 'none'] < rank[need]) continue;
    if (g.scope === null) return null;
    g.scope.forEach((id) => groups.add(id));
  }
  return [...groups];
}

/**
 * Where a role that does not restrict `field` lets the actor see it: the union of the scopes of exactly those
 * grants. `null` means everywhere, an empty list nowhere. A grant opens a field only for the members of its own groups,
 * so a role without a restriction for another group must not lift the restriction of this one.
 */
function fieldScope(actor: Actor, field: string, module: Module): string[] | null {
  const groups = new Set<string>();
  for (const g of actor.grants) {
    if (rank[g.permissions[module] ?? 'none'] < 1 || g.restricted.includes(field)) continue;
    if (g.scope === null) return null;
    g.scope.forEach((id) => groups.add(id));
  }
  return [...groups];
}

/**
 * How a field shows for the actor: `visible` for every member they may read, `hidden` for none, or `mixed` with the
 * groups whose members show it (the actor holds roles that treat the field differently from group to group).
 */
export type FieldState = 'visible' | 'hidden' | { groups: string[] };

export function fieldState(actor: Actor, field: string, module: Module = 'members'): FieldState {
  const open = fieldScope(actor, field === 'einvoice_address' ? 'email' : field, module);
  if (open === null) return 'visible';
  if (open.length === 0) return 'hidden';
  const readable = scopeOf(actor, module, 'read');
  // Open in every group the actor may read at all: the field simply is not restricted for them.
  if (readable !== null && readable.every((id) => open.includes(id))) return 'visible';
  return { groups: open };
}

/**
 * Fields that are not open for every member the actor may read. Strict on purpose: wherever there is no member at hand
 * to ask about (a search, a sort, a bulk action), a field that shows only in some groups counts as hidden.
 * Where a member is at hand, `fieldsMixed` and `openedFields` say which of them show for that member.
 */
export function restrictedFields(actor: Actor, module: Module = 'members'): Set<string> {
  const hidden = new Set<string>(RESTRICTABLE_FIELDS.filter((f) => fieldState(actor, f, module) !== 'visible'));
  // Columns that hold the same kind of data go with their field: the e-invoice address is an e-mail address.
  if (hidden.has('email')) hidden.add('einvoice_address');
  return hidden;
}

/** The restricted fields that show in some groups: field → groups. Empty for an actor whose roles agree. */
export function fieldsMixed(actor: Actor, module: Module = 'members'): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const f of RESTRICTABLE_FIELDS) {
    const state = fieldState(actor, f, module);
    if (typeof state === 'object') out.set(f, state.groups);
  }
  return out;
}

/** Money columns in lists and exports: read rights on the module, and TOTP set up where the role obliges it. */
export const seesMoney = (actor: Actor, m: 'fees' | 'sepa' | 'invoices') => can(actor, m, 'read') && !(actor.mfa?.required && !actor.mfa.enrolled);
/** IBANs in lists and exports: SEPA read rights, IBAN not restricted, and a second factor set up even where the role does not require one (#164). */
// Fails closed: an actor without second-factor state (API key) sees no IBAN.
// Per grant, not per actor: only grants that read SEPA and do not restrict the IBAN open it, each within its own scope.
export const ibanActor = (actor: Actor): Actor => ({ ...actor, grants: actor.grants.filter((g) => g.permissions.sepa && g.permissions.sepa !== 'none' && !g.restricted.includes('iban')) });
export const seesIban = (actor: Actor) => seesMoney(actor, 'sepa') && actor.mfa?.enrolled === true && ibanActor(actor).grants.length > 0;

/** Account security (second factor, sessions), keys and accesses are for the person at the keyboard: never an API key or an agent's token. */
export function requirePerson(actor: Actor) {
  if (actor.kind !== 'user' || actor.via === 'token') throw new Problem(403, 'person-required', 'Das geht nur angemeldet im Browser, nicht mit einem API-Schlüssel oder Agenten-Token.');
}

/** A signed-in user holding the built-in admin role for the whole club (an agent's unrestricted token counts, as its person). */
export const isClubAdmin = (actor: Actor) => actor.kind === 'user' && actor.grants.some((g) => g.builtinKey === 'admin' && g.scope === null);

export async function loadGrants(db: Db, userId: string): Promise<Grant[]> {
  const rows = await db
    .selectFrom('role_grant')
    .innerJoin('role', 'role.id', 'role_grant.role_id')
    .select(['role.id as roleId', 'role.name as roleName', 'role.builtin_key', 'role.permissions', 'role.restricted_fields', 'role_grant.scope_group_ids'])
    .where('role_grant.user_id', '=', userId)
    .execute();
  return rows.map((r) => ({ roleId: r.roleId, roleName: r.roleName, builtinKey: r.builtin_key, permissions: r.permissions, restricted: r.restricted_fields, scope: r.scope_group_ids }));
}

/** Directory entries have no group and include notes and contact channels. */
export function contactLevel(actor: Actor): Level {
  if (scopeOf(actor, 'members', 'read') !== null || ['email', 'phone', 'note'].some(f => fieldState(actor, f) !== 'visible')) return 'none';
  return scopeOf(actor, 'members', 'write') === null ? 'write' : 'read';
}
