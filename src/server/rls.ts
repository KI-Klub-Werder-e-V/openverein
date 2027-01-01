import { AsyncLocalStorage } from 'node:async_hooks';

export interface OrgKey {
  enc: Buffer;
  raw: Buffer;
}

export type TenantContext =
  | { kind: 'org'; organizationId: string; orgKey?: OrgKey }
  | { kind: 'system' };

const storage = new AsyncLocalStorage<TenantContext>();

/** Runs `fn` with PostgreSQL RLS and envelope encryption scoped to `organizationId`. */
export function runWithOrg<T>(organizationId: string, fn: () => T, orgKey?: OrgKey): T {
  return storage.run({ kind: 'org', organizationId, orgKey }, fn);
}

/** Runs `fn` outside any tenant scope (migrations, key loading, cross-tenant operator tasks). */
export function runAsSystem<T>(fn: () => T): T {
  return storage.run({ kind: 'system' }, fn);
}

export function currentTenant(): TenantContext | undefined {
  return storage.getStore();
}

export function currentOrgId(): string | undefined {
  const ctx = storage.getStore();
  return ctx?.kind === 'org' ? ctx.organizationId : undefined;
}

export function currentOrgKey(): OrgKey | undefined {
  const ctx = storage.getStore();
  return ctx?.kind === 'org' ? ctx.orgKey : undefined;
}
