import type { FastifyRequest } from 'fastify';
import type { Db } from './db.ts';
import { extensions } from './extensions.ts';

/** What a quota can cover: only uploaded files. Members, logins and exports are never counted. */
export type Countable = 'file';

export interface LimitHooks {
  /** Before an uploaded file is created; throw a Problem to refuse. `bytes` only for files. */
  assertCanAdd?: (ctx: { db: Db; organizationId: string; what: Countable; bytes?: number }) => Promise<void>;
  /**
   * Before every writing API request (not GET/HEAD/OPTIONS); throw a Problem to refuse (for example a read-only account).
   * It decides itself which writes stay open (sign-in, exports). `req.actor` is the admin access or null: on portal and
   * public routes it is null or an unrelated admin session, so resolve the club there with tenantForRequest (tenant.ts).
   * Not asked for /oauth/token, which lies outside /api: signing in stays possible, and whatever such a token then writes
   * passes here.
   */
  writeGuard?: (req: FastifyRequest) => Promise<void>;
}

/** Asks every registered extension; no extension, no limit. */
export async function assertCanAdd(db: Db, organizationId: string, what: Countable, bytes?: number) {
  for (const e of extensions) await e.limits?.assertCanAdd?.({ db, organizationId, what, bytes });
}

/** Called once per writing API request from app.ts. */
export async function writeGuard(req: FastifyRequest) {
  for (const e of extensions) await e.limits?.writeGuard?.(req);
}
