import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { client, enrollTotp, reset, setupClub, testApp } from './helpers.ts';

const ctx = await testApp();
afterAll(() => ctx.close());

const IBAN = 'DE89370400440532013000';
const IBAN_NEW = 'DE02120300000000202051';
// A valid PNG: one transparent pixel.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

let cookie: string;
let admin: ReturnType<typeof client>;
beforeEach(async () => {
  await reset(ctx.db);
  cookie = (await setupClub(ctx.app)).cookie;
  admin = client(ctx.app, { cookie });
});

/** A second admin, invited and signed in, who has set up nothing yet (the first admin sets up the second factor with the club). */
async function invitedAdmin() {
  const adminRole = (await admin.get('/roles')).body.find((r: { name: string }) => r.name === 'Admin');
  const created = await admin.post('/users', { name: 'Zweite Admin', email: 'zweit@example.org', grants: [{ roleId: adminRole.id, scopeGroupIds: null }] });
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  const res = await ctx.app.inject({ method: 'POST', url: '/api/v1/auth/accept-invite', payload: { token: created.body.inviteToken, password: 'ein-sehr-langes-passwort' } });
  expect(res.statusCode, res.body).toBe(200);
  const own = client(ctx.app, { cookie: `ov_session=${res.cookies.find((c) => c.name === 'ov_session')!.value}` });
  expect((await own.get('/auth/me')).body.mfa).toMatchObject({ required: true, enrolled: false });
  return own;
}
const staleStepUp = () => ctx.db.updateTable('session').set({ mfa_at: new Date(Date.now() - 3_600_000) }).execute();
const type = (r: { body: unknown }) => String((r.body as { type?: string }).type ?? '');
const ibanNow = async () => (await admin.get('/organization')).body.iban as string | null;
const signature = (c: { cookie: string }) => ctx.app.inject({ method: 'POST', url: '/api/v1/organization/signature', headers: { cookie: c.cookie, 'content-type': 'application/octet-stream', 'idempotency-key': crypto.randomUUID() }, payload: PNG });

describe('changing the bank details of the club needs a person with a fresh second factor', () => {
  it('refuses an admin who never set up a second factor', async () => {
    const res = await (await invitedAdmin()).patch('/organization', { iban: IBAN });
    expect(res.status, JSON.stringify(res.body)).toBe(403);
    expect(type(res)).toMatch(/totp-required$/);
    expect(await ibanNow()).toBeNull();
  });

  it('refuses a confirmation that is too old, accepts a fresh one', async () => {
    await enrollTotp(ctx.app, cookie);
    expect((await admin.patch('/organization', { iban: IBAN, bic: 'COBADEFFXXX', bankName: 'Commerzbank', creditorId: 'DE98ZZZ09999999999' })).status).toBe(200);
    await staleStepUp();
    for (const body of [{ iban: IBAN_NEW }, { bic: 'BYLADEM1001' }, { bankName: 'Andere Bank' }, { creditorId: 'DE28ZZZ09999999998' }]) {
      const res = await admin.patch('/organization', body);
      expect(res.status, JSON.stringify(body)).toBe(403);
      expect(type(res)).toMatch(/step-up-required$/);
    }
    expect(await ibanNow()).toBe(IBAN);
  });

  it('asks only for a real change of a payment field, everything else stays free', async () => {
    await enrollTotp(ctx.app, cookie);
    expect((await admin.patch('/organization', { iban: IBAN })).status).toBe(200);
    await staleStepUp();
    // The same value again is no change; other fields never asked for it.
    expect((await admin.patch('/organization', { iban: IBAN })).status).toBe(200);
    expect((await admin.patch('/organization', { name: 'TSV Neuer Name', street: 'Weg 2', city: 'Musterstadt', paymentTermsDays: 21 })).status).toBe(200);
  });

  it('refuses a club API key', async () => {
    await enrollTotp(ctx.app, cookie);
    const key = await admin.post('/api-tokens', { name: 'Schlüssel', roleId: (await admin.get('/roles')).body.find((r: { name: string }) => r.name === 'Admin').id });
    expect(key.status, JSON.stringify(key.body)).toBe(201);
    const api = client(ctx.app, { token: key.body.token });
    const res = await api.patch('/organization', { iban: IBAN_NEW });
    expect(res.status, JSON.stringify(res.body)).toBe(403);
    expect(type(res)).toMatch(/person-required$/);
    expect((await api.patch('/organization', { city: 'Neustadt' })).status).toBe(200);
  });

  it('protects the signature the same way', async () => {
    expect(type(await (await invitedAdmin()).del('/organization/signature'))).toMatch(/totp-required$/);
    await enrollTotp(ctx.app, cookie);
    expect((await signature({ cookie })).statusCode).toBe(200);
    await staleStepUp();
    expect(type(await admin.del('/organization/signature'))).toMatch(/step-up-required$/);
    expect(JSON.parse((await signature({ cookie })).body).type).toMatch(/step-up-required$/);
    expect((await admin.get('/organization')).body.hasSignature).toBe(true);
  });
});
