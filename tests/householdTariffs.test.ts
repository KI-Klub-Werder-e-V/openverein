import { afterAll, beforeEach, expect, it, vi } from 'vitest';
import { addDays } from '../src/shared/dates.ts';
import { client, reset, setupClub, testApp } from './helpers.ts';

const ctx = await testApp();
afterAll(() => ctx.close());
let admin: ReturnType<typeof client>;

beforeEach(async () => {
  await reset(ctx.db);
  admin = client(ctx.app, { cookie: (await setupClub(ctx.app)).cookie });
  await admin.patch('/organization', { street: 'Platz 1', postalCode: '12345', city: 'Musterstadt' });
});
const month = (offset: number) => {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + offset, 1)).toISOString().slice(0, 10);
};
const person = { firstName: 'Ada', lastName: 'Familie', birthDate: '1989-03-01', email: 'ada@example.org', street: 'Weg 1', postalCode: '12345', city: 'Musterstadt' };

async function fee(name: string, amountCents: number, householdMinMembers?: number, householdMaxMembers?: number) {
  const r = await admin.post('/fee-plans', { name, householdMinMembers, householdMaxMembers, version: { validFrom: '2020-01-01', intervalMonths: 1, amountCents } });
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  return r.body.id as string;
}
async function form(feePlanId: string) {
  const r = await admin.post('/application-forms', { slug: 'familienantrag', title: 'Haushaltsantrag', feePlanIds: [feePlanId], askMandate: false, consentText: 'Ich erkenne die Satzung an.' });
  expect(r.status).toBe(201);
}
async function submit(data: Record<string, unknown>, ip: string) {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() - 5000);
  let token: string;
  try {
    token = (await ctx.app.inject({ url: '/api/v1/public/forms/familienantrag' })).json().token;
  } finally {
    clock.mockRestore();
  }
  return ctx.app.inject({ method: 'POST', url: '/api/v1/public/forms/familienantrag/submit', remoteAddress: ip, payload: { token, consent: true, data } });
}

it('switches an existing paid member to a shared tariff without overlapping periods or repeat billing', async () => {
  const single = await fee('Einzel', 1800);
  const family = await fee('Partnerschaft', 2800, 2, 2);
  const payer = (await admin.post('/members', { ...person, firstName: 'Ben', birthDate: '1988-03-01', email: 'ben@example.org', joinDate: month(-1) })).body;
  expect((await admin.post(`/members/${payer.id}/fee-assignments`, { feePlanId: family, validFrom: month(0) })).status).toBe(409);
  expect((await admin.post(`/members/${payer.id}/fee-assignments`, { feePlanId: single, validFrom: month(-1) })).status).toBe(201);
  const first = await admin.post('/fee-runs', { until: addDays(month(0), -1) });
  expect(first.status).toBe(201);
  expect((await admin.post(`/fee-runs/${first.body.id}/post`, {})).status).toBe(200);
  const prior = (await admin.get('/invoices')).body.items[0];
  const payment = await admin.post(`/invoices/${prior.id}/payments`, { amountCents: 1800, bookedOn: new Date().toISOString().slice(0, 10), method: 'transfer' });
  expect(payment.status, JSON.stringify(payment.body)).toBe(201);

  await form(family);
  const tooMany = await submit({ ...person, feePlanId: family, household: { mode: 'new', authorized: true, people: [
    { firstName: 'Ben', lastName: 'Beispiel', birthDate: '1988-03-01', email: 'ben@example.org' },
    { firstName: 'Mia', lastName: 'Beispiel', birthDate: '1992-03-01', email: 'mia@example.org' },
  ] } }, '192.0.2.76');
  expect(tooMany.statusCode, tooMany.body).toBe(400);
  expect(tooMany.json().errors).toContainEqual({ field: 'data.feePlanId', message: 'Für diesen Tarif sind höchstens 2 Personen möglich.' });
  const pending = await submit({ ...person, feePlanId: family, household: { mode: 'join', reference: 'Ben Familie' } }, '192.0.2.77');
  expect(pending.statusCode, pending.body).toBe(201);
  const request = (await admin.get('/applications')).body[0];
  expect((await admin.post(`/applications/${request.id}/accept`, { joinDate: month(1) })).status).toBe(409);
  const accepted = await admin.post(`/applications/${request.id}/accept`, { joinDate: month(1), householdMemberId: payer.id });
  expect(accepted.status, JSON.stringify(accepted.body)).toBe(200);
  const hh = (await admin.get('/households')).body[0];
  expect(hh.payerPersonId).toBe(payer.personId);
  const third = await submit({ ...person, firstName: 'Lea', birthDate: '1997-04-04', email: 'lea@example.org',
    feePlanId: family, household: { mode: 'join', reference: 'Ben Familie' } }, '192.0.2.75');
  expect(third.statusCode, third.body).toBe(201);
  const thirdRequest = (await admin.get('/applications')).body.find((a: { data: { firstName: string } }) => a.data.firstName === 'Lea');
  const rejected = await admin.post(`/applications/${thirdRequest.id}/accept`, { joinDate: month(1), householdMemberId: payer.id });
  expect(rejected.status, JSON.stringify(rejected.body)).toBe(409);
  expect(rejected.body.type).toContain('household-size');
  expect((await admin.get('/households')).body[0].members).toHaveLength(2);
  const early = await admin.put(`/households/${hh.id}/tariff`, { feePlanId: family, validFrom: month(0) });
  expect(early.status).toBe(409);
  expect(hh.members.map((m: { memberId: string }) => m.memberId)).toEqual(expect.arrayContaining([payer.id, accepted.body.memberId]));

  const preview = await admin.post(`/households/${hh.id}/tariff/preview`, { feePlanId: family, validFrom: month(2) });
  expect(preview.status, JSON.stringify(preview.body)).toBe(200);
  expect(preview.body).toMatchObject({ planName: 'Partnerschaft', memberCount: 2, ending: expect.arrayContaining([expect.objectContaining({ planName: 'Partnerschaft' })]) });
  expect((await admin.get('/households')).body[0].tariffs).toHaveLength(1);
  // The old fee through the switch date is still due. Book it on its own first.
  const intermediate = await admin.post('/fee-runs', { until: addDays(month(1), -1) });
  expect((await admin.post(`/fee-runs/${intermediate.body.id}/post`, {})).status).toBe(200);
  const run = await admin.post('/fee-runs', { until: addDays(month(2), -1) });
  expect(run.body.totals.totalCents).toBe(2800);
  expect((await admin.post(`/fee-runs/${run.body.id}/post`, {})).status).toBe(200);
  const invoices = (await admin.get('/invoices')).body.items;
  expect(invoices.filter((inv: { totalCents: number }) => inv.totalCents === 2800)).toHaveLength(1);
  expect(invoices.find((inv: { id: string }) => inv.id === prior.id)).toMatchObject({ status: 'paid', totalCents: 1800 });
  expect((await admin.post('/fee-runs', { until: addDays(month(2), -1) })).body.totals.totalCents).toBe(0);
  expect((await admin.post(`/fee-runs/${run.body.id}/cancel`, {})).status).toBe(200);
  expect((await admin.post('/fee-runs', { until: addDays(month(2), -1) })).body.totals.totalCents).toBe(2800);
});

it('requires a complete group application and creates distinct members with one payer', async () => {
  const family = await fee('Familie', 3500, 3);
  await form(family);
  const one = { firstName: 'Mira', lastName: person.lastName, birthDate: '1992-02-01', email: 'mira@example.org' };
  const kid = { firstName: 'Tom', lastName: person.lastName, birthDate: '2019-05-01', email: 'tom@example.org', guardian: { name: 'Ada Familie', email: person.email } };
  const solo = await submit({ ...person, feePlanId: family }, '192.0.2.78');
  expect(solo.statusCode).toBe(400);
  const short = await submit({ ...person, feePlanId: family, household: { mode: 'new', authorized: true, people: [one] } }, '192.0.2.79');
  expect(short.statusCode).toBe(400);
  const submitted = await submit({ ...person, feePlanId: family, household: { mode: 'new', authorized: true, people: [one, kid] } }, '192.0.2.80');
  expect(submitted.statusCode, submitted.body).toBe(201);
  const pending = (await admin.get('/applications')).body[0];
  expect(pending.data.household.people).toHaveLength(2);
  const accepted = await admin.post(`/applications/${pending.id}/accept`, { joinDate: month(1) });
  expect(accepted.status, JSON.stringify(accepted.body)).toBe(200);
  const hh = (await admin.get('/households')).body[0];
  expect(hh.members).toHaveLength(3);
  const rows = await ctx.db.selectFrom('fee_assignment').select(['override_cents', 'tariff_household_id']).where('fee_plan_id', '=', family).execute();
  expect(rows).toEqual(expect.arrayContaining([{ override_cents: null, tariff_household_id: hh.id }, { override_cents: 0, tariff_household_id: hh.id }]));
  expect(rows.filter((r) => r.override_cents === null)).toHaveLength(1);
  expect((await admin.post('/fee-runs', { until: addDays(month(2), -1) })).body.totals.totalCents).toBe(3500);
  const child = hh.members.find((m: { name: string }) => m.name.includes('Tom'));
  await ctx.db.updateTable('member').set({ exit_date: addDays(month(2), -1) }).where('id', '=', child.memberId).execute();
  const next = await admin.post('/fee-runs', { until: addDays(month(3), -1) });
  expect(next.body.totals.totalCents).toBe(3500);
  expect(next.body.members.flatMap((m: { warnings: string[] }) => m.warnings)).toContain('Haushaltstarif prüfen: Mitgliederzahl oder zahlende Person passt nicht.');
});

it('previews and posts past individual, household and individual periods exactly once', async () => {
  const single = await fee('Einzel', 1800);
  const family = await fee('Familie', 2800, 2);
  const payer = (await admin.post('/members', { ...person, joinDate: month(-4) })).body;
  const partner = (await admin.post('/members', { ...person, firstName: 'Ben', email: 'ben@example.org', joinDate: month(-3) })).body;
  const hh = (await admin.post('/households', { name: 'Familie', payerPersonId: payer.personId, memberIds: [payer.id, partner.id] })).body;
  const path = `/households/${hh.id}/tariff`;
  const fees = `/members/${payer.id}/fee-assignments`;
  expect((await admin.post(fees, { feePlanId: single, validFrom: month(-4) })).status).toBe(201);
  expect((await admin.put(path, { feePlanId: family, validFrom: month(-4) })).body.type).toContain('household-size');
  const change = { feePlanId: family, validFrom: month(-3) };
  expect((await admin.post(`${path}/preview`, change)).body.ending).toMatchObject([{ planName: 'Einzel' }]);
  expect((await admin.put(path, change)).status).toBe(200);
  expect((await admin.put(path, { feePlanId: null, validFrom: month(-1) })).status).toBe(200);
  expect((await admin.post(fees, { feePlanId: single, validFrom: month(-1) })).status).toBe(201);
  const until = addDays(month(0), -1);
  const run = await admin.post('/fee-runs', { until });
  expect(run.body.totals.totalCents).toBe(2 * 1800 + 2 * 2800);
  expect((await admin.post(`/fee-runs/${run.body.id}/post`, {})).status).toBe(200);
  const retry = { feePlanId: family, validFrom: month(-1) };
  expect((await admin.post(`${path}/preview`, retry)).body.type).toContain('billed-period');
  expect((await admin.put(path, retry)).body.type).toContain('billed-period');
  expect((await admin.post('/fee-runs', { until })).body.totals.totalCents).toBe(0);
});
