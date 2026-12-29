import { afterAll, beforeEach, expect, it } from 'vitest';
import { client, reset, setupClub, testApp, userWithRole } from './helpers.ts';
import { setMailer } from '../src/server/mail/transport.ts';

const ctx = await testApp();
afterAll(() => ctx.close());
let admin: ReturnType<typeof client>;
let cookie: string;
beforeEach(async () => {
  await reset(ctx.db);
  setMailer(null);
  cookie = (await setupClub(ctx.app)).cookie;
  admin = client(ctx.app, { cookie });
  expect((await admin.post('/application-forms', { slug: 'mitmachen', title: 'Mitglied werden', groupIds: [], feePlanIds: [], consentText: 'Ich erkenne die Satzung an und willige in die Datenverarbeitung ein.', allowedOrigins: [] })).status).toBe(201);
});

async function submit(firstName: string, gender?: string) {
  const token = (await ctx.app.inject({ url: '/api/v1/public/forms/mitmachen' })).json().token;
  await new Promise((r) => setTimeout(r, 3100)); // the form refuses faster submissions
  const r = await ctx.app.inject({ method: 'POST', url: '/api/v1/public/forms/mitmachen/submit', payload: { token, consent: true, data: { firstName, lastName: 'Lustig', birthDate: '1990-05-02', email: `${firstName.toLowerCase()}@example.org`, street: 'Am Bad 3', postalCode: '12345', city: 'Musterstadt', groupIds: [], gender } } });
  expect(r.statusCode, r.body).toBeLessThan(300);
}

it('the stated gender reaches the member, but not a role that may not see it', async () => {
  await submit('Lena', 'female');
  await submit('Ohne');
  const role = await admin.post('/roles', { name: 'Ohne Geschlecht', permissions: { members: 'write' }, restrictedFields: ['gender'] });
  expect(role.status, JSON.stringify(role.body)).toBe(201);
  const limited = client(ctx.app, { cookie: await userWithRole(ctx.app, cookie, 'Ohne Geschlecht') });
  type A = { id: string; data: { firstName: string; gender?: string | null } };
  const seen = (await limited.get('/applications')).body as A[];
  expect(seen).toHaveLength(2);
  expect(seen.every((a) => !a.data.gender)).toBe(true);

  const all = (await admin.get('/applications')).body as A[];
  const lena = all.find((a) => a.data.firstName === 'Lena')!;
  expect(lena.data.gender).toBe('female');
  expect((await limited.post(`/applications/${lena.id}/accept`, {})).status).toBe(403);
  // Nothing stated: nothing hidden would be written.
  expect((await limited.post(`/applications/${all.find((a) => a.data.firstName === 'Ohne')!.id}/accept`, {})).status).toBe(200);
  const accepted = await admin.post(`/applications/${lena.id}/accept`, { ignoreDuplicates: true });
  expect(accepted.status, JSON.stringify(accepted.body)).toBe(200);
  expect((await admin.get(`/members/${accepted.body.memberId}`)).body.gender).toBe('female');
});
