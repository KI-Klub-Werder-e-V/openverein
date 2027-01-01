import type { FastifyRequest } from 'fastify';
import { config } from './config.ts';
import type { Db } from './db.ts';

export const hostOf = (req: Pick<FastifyRequest, 'hostname'>) => req.hostname.toLowerCase().replace(/:\d+$/, '');

/**
 * The club a public request (sign-in, portal) is meant for. One club per installation: that club. Managed hosting
 * (MULTI_TENANT=true): the club whose host name the request came in on, or none.
 */
export async function tenantForRequest(db: Db, req: Pick<FastifyRequest, 'hostname'>) {
  const q = db.selectFrom('organization').select(['id', 'hostname', 'portal_magic_link']);
  if (!config.multiTenant) return q.orderBy('created_at').executeTakeFirst();
  return q.where('hostname', '=', hostOf(req)).executeTakeFirst();
}

/** Managed hosting: whether the request came in on this club's own host name. With one club per installation always. */
export async function onOwnHost(db: Db, req: Pick<FastifyRequest, 'hostname'>, organizationId: string) {
  return !config.multiTenant || (await tenantForRequest(db, req))?.id === organizationId;
}

/** Base address for links in mails of one club: its own host under managed hosting, else PUBLIC_URL. */
export function baseUrlOf(org: { hostname: string | null } | undefined) {
  return config.multiTenant && org?.hostname ? `https://${org.hostname}` : config.publicUrl;
}

export async function baseUrlFor(db: Db, organizationId: string) {
  return baseUrlOf(await db.selectFrom('organization').select('hostname').where('id', '=', organizationId).executeTakeFirst());
}
