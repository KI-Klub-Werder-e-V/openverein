import { config } from '../config.ts';
import type { Db } from '../db.ts';
import { loadGrants, mfaRequired, type Actor } from '../policy.ts';

/** Current account permissions for background work, without a step-up confirmation. */
export async function backgroundActor(db: Db, organizationId: string, userId: string | null, allowOidc: boolean): Promise<Actor | null> {
  const user = userId ? await db.selectFrom('app_user').innerJoin('organization', 'organization.id', 'app_user.organization_id').select(['app_user.id', 'app_user.name', 'app_user.status', 'app_user.organization_id', 'app_user.totp_enabled_at', 'app_user.passkey_count', 'organization.is_demo', 'organization.oidc_enabled']).where('app_user.id', '=', userId).executeTakeFirst() : undefined;
  if (!user || user.status !== 'active' || user.organization_id !== organizationId) return null;
  const grants = await loadGrants(db, user.id);
  // The second factor as it is now, as for a session: a reset second factor closes finance data to the job too. No
  // fresh confirmation (`at`): a job never passes a step-up check.
  const demo = config.demoMode || user.is_demo;
  // A person whose second factor is the provider's MFA (#140) counts while the operator trusts it, the club still uses the
  // provider and such a session is open; never for an agent's job (as for agent tokens themselves, `auth/session.ts`).
  const oidc = allowOidc && config.oidcTrustMfa && user.oidc_enabled && !!(await db.selectFrom('session').select('token_hash').where('user_id', '=', user.id).where('mfa_oidc', '=', true).where('expires_at', '>', new Date()).executeTakeFirst());
  const mfa = { required: !demo && mfaRequired(grants), enrolled: demo || !!user.totp_enabled_at || user.passkey_count > 0 || oidc, at: null };
  return { kind: 'user', id: user.id, userId: user.id, name: user.name, organizationId, grants, mfa };
}
