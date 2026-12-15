import { afterAll, afterEach, beforeEach, expect, it, vi } from 'vitest';
import { isNewer } from '../src/shared/system.ts';
import { client, reset, setupClub, testApp, userWithRole } from './helpers.ts';

const ctx = await testApp();
afterAll(() => ctx.close());
afterEach(() => vi.unstubAllGlobals());
let cookie: string;
beforeEach(async () => {
  await reset(ctx.db);
  cookie = (await setupClub(ctx.app)).cookie;
});

it('compares release numbers, not strings', () => {
  expect(isNewer('0.10.0', '0.9.9')).toBe(true);
  expect(isNewer('1.0.0', '0.9.9')).toBe(true);
  expect(isNewer('0.2.0', '0.2.0')).toBe(false);
  expect(isNewer('0.1.9', '0.2.0')).toBe(false);
});

it('shows the installed version, asks GitHub for the latest one and survives GitHub being down', async () => {
  const admin = client(ctx.app, { cookie });
  const installed = (await admin.get('/system/version')).body;
  expect(installed).toMatchObject({ version: expect.stringMatching(/^\d+\.\d+\.\d+$/), updateCommand: './ovctl update' });

  const github = vi.fn<() => Promise<Response>>(() => Promise.reject(new TypeError('offline')));
  vi.stubGlobal('fetch', github);
  expect((await admin.get('/system/latest-release')).status).toBe(502);
  // A tag that is no release number never reaches the page.
  github.mockImplementation(() => Promise.resolve(Response.json({ tag_name: 'nightly"><script>', published_at: '2027-01-02T10:00:00Z', body: '' })));
  expect((await admin.get('/system/latest-release')).status).toBe(502);
  github.mockImplementation(() => Promise.resolve(Response.json({ tag_name: 'v99.0.0', published_at: '2027-01-02T10:00:00Z', body: '## Neu\n\n- Dunkel' })));
  const r = await admin.get('/system/latest-release');
  expect(r.body).toEqual({ version: '99.0.0', newer: true, publishedAt: '2027-01-02T10:00:00Z', notes: '## Neu\n\n- Dunkel', url: 'https://github.com/KI-Klub-Werder-e-V/openverein/releases/tag/v99.0.0' });
  await admin.get('/system/latest-release');
  expect(github).toHaveBeenCalledTimes(3);

  const trainer = client(ctx.app, { cookie: await userWithRole(ctx.app, cookie, 'Trainer:in', null) });
  expect((await trainer.get('/system/version')).status).toBe(403);
  expect((await trainer.get('/system/latest-release')).status).toBe(403);
});
