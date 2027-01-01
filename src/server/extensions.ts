import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { FastifyPluginAsync } from 'fastify';
import type { Db } from './db.ts';
import type { LimitHooks } from './limits.ts';

/**
 * Extension points for a fork (for example a hosted edition), so it adds code without editing shared files.
 * A fork puts `src/cloud/server/index.ts` next to `src/server` with a default export of one ServerExtension (or an
 * array); it is loaded once at start, before migrations run and before the app is built. Nothing there: nothing changes.
 */
export interface ServerExtension {
  /** Shown in errors and logs. */
  name: string;
  /** Registered at the root after every built-in route (API routes under /api/v1 belong in the plugin's own prefix). */
  plugin?: FastifyPluginAsync;
  /** Date-driven work, started at server start and every hour (startHourlyHooks); nothing waits for it. */
  hourly?: (db: Db) => Promise<unknown>;
  /** Absolute folders of extra `*.sql` migrations; they run after the built-in ones, file names must not repeat. */
  migrations?: string[];
  /** Called at start and when the app is built: throw an Error with a plain message to refuse a bad configuration. */
  checkConfig?: () => void;
  /** Quotas and read-only switch (limits.ts). */
  limits?: LimitHooks;
}

/** Registered extensions; tests push and remove entries directly. */
export const extensions: ServerExtension[] = [];

const FORK_ENTRY = fileURLToPath(new URL('../cloud/server/index.ts', import.meta.url));
let loaded: Promise<void> | undefined;

/** Loads the fork's entry point once, if it exists, and runs every config check. Safe to call many times. */
export function loadExtensions() {
  loaded ??= (async () => {
    if (!existsSync(FORK_ENTRY)) return;
    const mod = (await import(FORK_ENTRY)) as { default?: ServerExtension | ServerExtension[] };
    if (!mod.default) throw new Error(`${FORK_ENTRY} braucht einen default-Export (ServerExtension).`);
    extensions.push(...[mod.default].flat());
  })();
  return loaded.then(() => {
    for (const e of extensions) e.checkConfig?.();
  });
}

const running = new Set<ServerExtension>();

/**
 * Starts every extension's hourly work on its own and returns at once: a hook that throws or hangs stops neither the
 * server nor another hook. A hook whose last run is still going is not started again, only reported.
 */
export function startHourlyHooks(db: Db, onError: (extension: string, err: unknown) => void) {
  for (const e of extensions) {
    if (!e.hourly) continue;
    if (running.has(e)) {
      onError(e.name, new Error('hourly: the last run is still going, this one is skipped'));
      continue;
    }
    running.add(e);
    // The async wrapper also turns a synchronous throw into a rejection.
    void (async () => e.hourly!(db))().catch((err: unknown) => onError(e.name, err)).finally(() => running.delete(e));
  }
}
