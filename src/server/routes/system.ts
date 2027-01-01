import type { FastifyBaseLogger } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { readFileSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { join } from 'node:path';
import { sql } from 'kysely';
import { z } from 'zod';
import { config } from '../config.ts';
import { DEMO_LOGIN } from '../demo/login.ts';
import { instanceVersion, isNewer, latestRelease, type LatestRelease } from '../../shared/system.ts';
import { requireActor } from '../auth/session.ts';
import { Problem } from '../http/problem.ts';
import { requirePermission } from '../policy.ts';

const VERSION = (JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8')) as { version: string }).version;
const REPO = 'KI-Klub-Werder-e-V/openverein';

const githubRelease = z.object({ tag_name: z.string().regex(/^v\d+\.\d+\.\d+$/), published_at: z.iso.datetime(), body: z.string().nullish() });
/** Kept for ten minutes: GitHub allows 60 anonymous requests an hour per address. */
let release: { at: number; value: LatestRelease } | null = null;
/** Asked only when someone presses the button; GitHub sees this server's address and nothing about the club. */
async function fetchLatestRelease(log: FastifyBaseLogger) {
  if (release && Date.now() - release.at < 600_000) return release.value;
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'openverein' }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(`GitHub ${r.status}`);
    const g = githubRelease.parse(await r.json());
    const version = g.tag_name.slice(1);
    release = { at: Date.now(), value: { version, newer: isNewer(version, VERSION), publishedAt: g.published_at, notes: g.body ?? '', url: `https://github.com/${REPO}/releases/tag/${g.tag_name}` } };
    return release.value;
  } catch (err) {
    log.warn({ err }, 'release check failed');
    throw new Problem(502, 'release-check', 'GitHub antwortet gerade nicht.', 'Versuche es später noch einmal, oder sieh direkt auf GitHub nach.');
  }
}

// The demo start page shows the repository's stars; asked from here so visitors' browsers never contact GitHub.
const stars: { n: number | null; at: number } = { n: null, at: 0 };
function githubStars() {
  if (Date.now() - stars.at > 3_600_000) {
    stars.at = Date.now();
    fetch('https://api.github.com/repos/KI-Klub-Werder-e-V/openverein', { headers: { accept: 'application/vnd.github+json', 'user-agent': 'openverein' }, signal: AbortSignal.timeout(5000) })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { stargazers_count?: unknown } | null) => { if (typeof j?.stargazers_count === 'number') stars.n = j.stargazers_count; }, () => {});
  }
  return stars.n;
}

export const systemRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get('/health', { schema: { security: [], tags: ['system'], summary: 'Lebenszeichen und Datenbankverbindung', response: { 200: z.object({ ok: z.boolean() }) } } }, async () => {
    await sql`select 1`.execute(app.db);
    return { ok: true };
  });

  // Caddy's on-demand TLS asks here before it fetches a certificate (deploy/Caddyfile.multi). Caddy asks directly, without
  // X-Forwarded-For, and always from one address, so only requests that came through the proxy count against the limit.
  app.get('/system/tls-allowed', { config: { rateLimit: { allowList: (req) => !req.headers['x-forwarded-for'] } }, schema: { hide: true, security: [], querystring: z.object({ domain: z.string() }) } }, async (req, reply) => {
    const domain = req.query.domain.toLowerCase();
    const known = config.multiTenant && (domain === new URL(config.publicUrl).hostname || !!(await app.db.selectFrom('organization').select('id').where('hostname', '=', domain).executeTakeFirst()));
    return reply.status(known ? 200 : 404).send();
  });

  app.get('/config', { schema: { security: [], tags: ['system'], summary: 'Öffentliche Einstellungen der Instanz', response: { 200: z.object({ demo: z.boolean(), demoLogin: z.object({ email: z.string(), password: z.string() }).nullable(), demoMemberEmail: z.string().nullable(), demoResetHours: z.number().nullable(), githubStars: z.number().nullable() }) } } }, async () => ({
    demo: config.demoMode,
    demoLogin: config.demoMode ? DEMO_LOGIN : null,
    // A member of the demo club for the portal's sign-in page (asked each time: visitors may edit or remove members).
    demoMemberEmail: config.demoMode ? ((await app.db.selectFrom('member').innerJoin('person', 'person.id', 'member.person_id').select('person.email').where('member.status', '=', 'active').where('person.email', 'is not', null).orderBy('member.membership_number').limit(1).executeTakeFirst())?.email ?? null) : null,
    // How often the demo starts afresh (0: never), for the demo start page.
    demoResetHours: config.demoMode ? config.demoResetHours : null,
    githubStars: config.demoMode ? githubStars() : null,
  }));

  app.get('/system/version', { config: { agent: { modules: ['settings'] } }, schema: { tags: ['system'], summary: 'Installierte Version und letztes Update', response: { 200: instanceVersion } } }, async (req) => {
    requirePermission(requireActor(req), 'settings', 'read');
    // An update builds the web app anew, so its file date is the date of the update.
    const built = await stat(join(config.webDist, 'index.html')).catch(() => null);
    return { version: VERSION, updatedAt: built?.mtime.toISOString() ?? null, updateCommand: config.multiTenant ? null : './ovctl update' };
  });

  app.get('/system/latest-release', { config: { agent: { modules: ['settings'] } }, schema: { tags: ['system'], summary: 'Neueste veröffentlichte Version bei GitHub nachsehen', response: { 200: latestRelease } } }, async (req) => {
    requirePermission(requireActor(req), 'settings', 'read');
    return fetchLatestRelease(req.log);
  });
};
