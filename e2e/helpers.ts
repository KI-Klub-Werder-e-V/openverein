import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { APIRequestContext, Page } from '@playwright/test';
import { codeAt, currentStep } from '../src/server/auth/totp.ts';

export const ADMIN = { email: 'erika@example.org', password: 'korrekt-pferd-batterie' };
// The first spec sets up TOTP for the admin and leaves the session here for the specs after it.
const STATE = 'test-results/.e2e-admin.json';
const STEP_UP_MAX_AGE = 8 * 60_000;
type AdminState = { secret: string; confirmedAt?: number; cookies: { name: string; value: string; domain: string; path: string }[] };

export function saveAdmin(state: AdminState) {
  writeFileSync(STATE, JSON.stringify({ ...state, confirmedAt: Date.now() }));
}

/** Signs in as the e2e admin: reuses the stored session, else logs in (with TOTP), else sets up the club. */
export async function signIn(page: Page) {
  const setup = await page.request.get('/api/v1/setup');
  if ((await setup.json()).needsSetup) {
    await page.request.post('/api/v1/setup', { data: { clubName: 'TSV Musterstadt 1890 e.V.', name: 'Erika Mustermann', ...ADMIN } });
    return;
  }
  const saved = existsSync(STATE) ? (JSON.parse(readFileSync(STATE, 'utf8')) as AdminState) : null;
  if (saved) {
    await page.context().addCookies(saved.cookies);
    if ((await page.request.get('/api/v1/auth/me')).ok()) {
      if (saved.confirmedAt && Date.now() - saved.confirmedAt < STEP_UP_MAX_AGE) return;
      // Critical admin actions require a second-factor confirmation from the last ten minutes. Long-running
      // browser checks can outlive that window, so renew it before handing the session to another spec.
      for (let offset = 0; offset < 3; offset++) {
        const renewed = await page.request.post('/api/v1/auth/step-up', { data: { code: codeAt(saved.secret, currentStep() + offset) } });
        if (renewed.ok()) {
          saveAdmin({ ...saved, cookies: (await page.context().cookies()).filter((cookie) => cookie.name === 'ov_session') });
          return;
        }
      }
    }
  }
  const r = await (await page.request.post('/api/v1/auth/login', { data: ADMIN })).json();
  if (r.totpRequired && saved) {
    let loggedIn = false;
    for (let offset = 0; offset < 3; offset++) {
      const response = await page.request.post('/api/v1/auth/login/totp', { data: { ticket: r.ticket, code: codeAt(saved.secret, currentStep() + offset) } });
      if (response.ok()) { loggedIn = true; break; }
    }
    if (!loggedIn) throw new Error('E2E-Admin konnte nicht mit dem zweiten Faktor angemeldet werden.');
    saveAdmin({ ...saved, cookies: (await page.context().cookies()).filter((cookie) => cookie.name === 'ov_session') });
  }
}

export async function enableProfileMaintenance(request: APIRequestContext) {
  const types = await (await request.get('/api/v1/profile-types')).json();
  if (!types.length) {
    const saved = await request.put('/api/v1/profile-types', { data: { types: [{ key: 'team', label: 'Team' }] } });
    if (!saved.ok()) throw new Error(await saved.text());
  }
  const { portalFeatures } = await (await request.get('/api/v1/organization')).json();
  const saved = await request.patch('/api/v1/organization', { headers: { 'if-match': '*' }, data: { portalFeatures: { ...portalFeatures, profilePage: true } } });
  if (!saved.ok()) throw new Error(await saved.text());
}

const MAILPIT = process.env.MAILPIT_URL ?? 'http://localhost:18025';

/**
 * The portal sign-in code mailed to `email`. Mailpit is shared, and parallel vitest runs empty it in beforeEach, so a
 * mail can vanish before it is read: then ask for a new code (any live code signs in; the cap is three per hour).
 */
export async function mailedCode(request: APIRequestContext, email: string) {
  for (let i = 1; i <= 45; i++) {
    const found = await (await request.get(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
    const code = found.messages?.length ? String((await (await request.get(`${MAILPIT}/api/v1/message/${found.messages[0].ID}`)).json()).Text).match(/\b(\d{6})\b/)?.[1] : undefined;
    if (code) return code;
    if (i % 15 === 0) await request.post('/api/v1/portal/auth/request-code', { data: { email } });
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`No sign-in code mailed to ${email}`);
}
