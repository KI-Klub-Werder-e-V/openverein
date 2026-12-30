import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { config } from '../src/server/config.ts';
import { seedDemo, testIban, wipe } from '../src/server/demo/seed.ts';
import { migrate } from '../src/server/migrate.ts';
import { testDbUrl } from './global-setup.ts';
import { isValidIban } from '../src/shared/iban.ts';
import { client, reset, setupClub, testApp } from './helpers.ts';

const ctx = await testApp();
afterAll(() => ctx.close());
beforeEach(() => reset(ctx.db));

describe('demo mode', () => {
  it('makes valid test IBANs', () => {
    for (let i = 0; i < 20; i++) expect(isValidIban(testIban('37040044', 1000000 + i))).toBe(true);
  });

  it('loads the demo club, refuses a second load without reset, and never touches a real club', async () => {
    const r = await seedDemo(ctx.db, { members: 12 });
    expect(r.members).toBe(12);
    expect((await ctx.db.selectFrom('organization').select('portal_features').executeTakeFirstOrThrow()).portal_features).toMatchObject({ profilePage: true });
    expect((await ctx.db.selectFrom('organization').select('is_demo').executeTakeFirstOrThrow()).is_demo).toBe(true);
    expect((await ctx.db.selectFrom('invoice').select('id').execute()).length).toBeGreaterThan(0);
    await expect(seedDemo(ctx.db, { members: 12 })).rejects.toThrow(/schon geladen/);
    await seedDemo(ctx.db, { reset: true, members: 5 });
    expect(await ctx.db.selectFrom('member').select('id').execute()).toHaveLength(5);

    await reset(ctx.db);
    await setupClub(ctx.app);
    await expect(seedDemo(ctx.db, { reset: true })).rejects.toThrow(/echten Verein/);
  }, 120_000);

  it('locks account and upload routes in the public demo', async () => {
    const cookie = (await setupClub(ctx.app)).cookie;
    const admin = client(ctx.app, { cookie });
    config.demoMode = true;
    try {
      expect((await admin.post('/contacts/import', [{ lastName: 'Test' }])).status).toBe(403);
      expect((await admin.post('/api-tokens', { name: 'x', roleId: '01a00000-0000-7000-8000-000000000000' })).status).toBe(403);
      expect((await admin.post('/users', { name: 'X', email: 'x@example.org', grants: [] })).status).toBe(403);
      // The demo password is public: nobody may change it for everyone else.
      expect((await admin.post('/auth/password', { currentPassword: 'x', newPassword: 'ein-ganz-neues-passwort' })).status).toBe(403);
      expect((await admin.get('/users')).status).toBe(200);
      // Every byte upload and every import is locked, whatever its route (Codex review of #11).
      const raw = (url: string) => ctx.app.inject({ method: 'POST', url: `/api/v1${url}`, headers: { cookie, 'content-type': 'application/octet-stream', 'x-file-name': 'a.pdf' }, payload: 'x' });
      expect((await raw('/files')).statusCode).toBe(403);
      expect((await raw('/receipts/files')).statusCode).toBe(403);
      // The one exception: a portal receipt is taken and swapped for a stand-in (tests/portalFixes.test.ts).
      expect((await raw('/portal/expenses/files')).statusCode).toBe(401);
      const cal = (await admin.post('/calendars', { name: 'K' })).body.id;
      expect((await admin.post(`/calendars/${cal}/import`, { content: 'BEGIN:VCALENDAR' })).status).toBe(403);
      // Percent-encoded paths route to the same handler and must hit the same lock.
      expect((await ctx.app.inject({ method: 'POST', url: '/api/v1/%75sers', headers: { cookie }, payload: { name: 'X', email: 'x@example.org', grants: [] } })).statusCode).toBe(403);
      // Nobody but the demo seed may run setup on a demo instance.
      await reset(ctx.db);
      expect((await ctx.app.inject({ method: 'POST', url: '/api/v1/setup', payload: { clubName: 'Fremd', name: 'X Y', email: 'x@example.org', password: 'ein-langes-passwort' } })).statusCode).toBe(403);
    } finally {
      config.demoMode = false;
    }
  });

  it('tells the web app about the demo (start page, reset interval) only in demo mode', async () => {
    const off = (await ctx.app.inject({ url: '/api/v1/config' })).json();
    expect(off).toEqual({ demo: false, demoLogin: null, demoMemberEmail: null, demoResetHours: null, githubStars: null });
    config.demoMode = true;
    try {
      const on = (await ctx.app.inject({ url: '/api/v1/config' })).json();
      expect(on.demo).toBe(true);
      expect(on.demoResetHours).toBe(config.demoResetHours);
    } finally {
      config.demoMode = false;
    }
  });

  it('keeps OpenVerein\'s own look on the demo sign-in pages, lets visitors try colours and offers a member for the portal sign-in', async () => {
    const { cookie } = await setupClub(ctx.app);
    const admin = client(ctx.app, { cookie });
    expect((await admin.patch('/organization', { brandPrimary: '#0b3d2e' })).status).toBe(200);
    const m = await admin.post('/members', { firstName: 'Mia', lastName: 'Demo', birthDate: '1990-01-01', email: 'mia@example.org', joinDate: '2020-01-01' });
    expect(m.status).toBe(201);
    config.demoMode = true;
    try {
      expect((await ctx.app.inject({ url: '/api/v1/public/branding' })).json()).toEqual({ name: null, portalName: null, brandPrimary: null, brandSecondary: null, logoUrl: null });
      // Inside the app visitors see and change the colours, also very light ones; the portal name stays locked.
      expect((await admin.get('/auth/me')).body.organization.brandPrimary).toBe('#0b3d2e');
      expect((await admin.patch('/organization', { brandSecondary: '#ffee88' })).status).toBe(200);
      expect((await ctx.app.inject({ url: '/api/v1/public/branding' })).json().brandSecondary).toBeNull();
      // Same for the portal's manifest: the public demo installs as the product, not as somebody's club.
      expect((await ctx.app.inject({ url: '/api/v1/public/portal.webmanifest' })).json()).toMatchObject({ name: 'Mitgliederportal', short_name: 'Verein' });
      expect((await admin.patch('/organization', { portalName: 'Klubraum' })).status).toBe(403);
      // The logo can be replaced and removed; the demo shows it to signed-in visitors only, and other uploads stay locked.
      const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGM4IScHAAK2AQU0pnWqAAAAAElFTkSuQmCC', 'base64');
      const up = await ctx.app.inject({ method: 'POST', url: '/api/v1/organization/logo', headers: { 'content-type': 'application/octet-stream', cookie }, payload: png });
      expect(up.statusCode).toBe(200);
      const logoUrl = up.json().logoUrl as string;
      expect((await ctx.app.inject({ url: logoUrl })).statusCode).toBe(401);
      const seen = await admin.get(logoUrl.replace('/api/v1', ''));
      expect(seen.status).toBe(200);
      expect((await admin.del('/organization/logo')).status).toBe(200);
      // The signature is not one of them: a logo only shows, a signature gets printed onto documents the club issues.
      expect((await ctx.app.inject({ method: 'POST', url: '/api/v1/organization/signature', headers: { 'content-type': 'application/octet-stream', cookie }, payload: png })).statusCode).toBe(403);
      expect((await ctx.app.inject({ method: 'POST', url: '/api/v1/files', headers: { 'content-type': 'application/octet-stream', cookie }, payload: png })).statusCode).toBe(403);
      expect((await admin.patch('/organization', { city: 'Werder' })).status).toBe(200);
      expect((await ctx.app.inject({ url: '/api/v1/config' })).json().demoMemberEmail).toBe('mia@example.org');
    } finally {
      config.demoMode = false;
    }
  });

  it('keeps the migration ledger when wiping', async () => {
    await wipe(ctx.db);
    await expect(migrate(testDbUrl, () => {})).resolves.not.toThrow();
  });

  it('validates the reset interval and keeps the last reset across restarts', async () => {
    const { demoResetHours } = await import('../src/server/config.ts');
    expect(demoResetHours(undefined)).toBe(24);
    expect(demoResetHours('0')).toBe(0);
    expect(() => demoResetHours('24h')).toThrow(/ganze Zahl/);
    expect(() => demoResetHours('1000')).toThrow();
    const { markDemoReset, resetDemoIfDue } = await import('../src/server/demo/reset.ts');
    await markDemoReset(ctx.db);
    expect(await resetDemoIfDue(ctx.db, 24)).toBe(false);
    expect(await resetDemoIfDue(ctx.db, 0)).toBe(false);
  });
});
