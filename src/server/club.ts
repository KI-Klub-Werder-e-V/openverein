import { AsyncLocalStorage } from 'node:async_hooks';
import { config } from './config.ts';

/** Which club the running code works for. `null` = operator work across all clubs. */
const scope = new AsyncLocalStorage<{ club: string | null }>();

/** A club id that no club has: a request on an unknown host name sees no rows. */
export const NO_CLUB = '00000000-0000-0000-0000-000000000000';

/** Everything `fn` does in the database sees and writes only this club's rows (clubIsolation.ts). */
export const asClub = <T>(organizationId: string, fn: () => T): T => scope.run({ club: organizationId }, fn);

/** Work across all clubs: start-up, housekeeping, the operator API. Never for work on behalf of a club's users. */
export const asOperator = <T>(fn: () => T): T => scope.run({ club: null }, fn);

/** The club for a database connection handed out now, null for all clubs. Several clubs and no scope: refused. */
export function currentClub(): string | null {
  if (!config.multiTenant) return null;
  const s = scope.getStore();
  if (!s) throw new Error('Database access without a club: wrap it in asClub() or asOperator() (src/server/club.ts).');
  return s.club;
}
