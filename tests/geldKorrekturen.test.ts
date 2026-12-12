import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { addDays } from '../src/shared/dates.ts';
import { orgToday } from '../src/server/members/query.ts';
import { pdfTaxes } from '../src/server/invoices/pdf.ts';
import { vatGroup } from '../src/server/invoices/xrechnung.ts';
import { client, reset, setupClub, testApp, userWithRole } from './helpers.ts';

const ctx = await testApp();
afterAll(() => ctx.close());

let admin: ReturnType<typeof client>;
let adminCookie: string;
let orgId: string;
beforeEach(async () => {
  await reset(ctx.db);
  adminCookie = (await setupClub(ctx.app)).cookie;
  admin = client(ctx.app, { cookie: adminCookie });
  await admin.patch('/organization', { street: 'Platz 1', postalCode: '12345', city: 'Musterstadt' });
  orgId = (await ctx.db.selectFrom('organization').select('id').executeTakeFirstOrThrow()).id;
});

async function member(firstName: string, planId?: string, extra: Record<string, unknown> = {}) {
  const m = (await admin.post('/members', { firstName, lastName: 'Geld', birthDate: '1980-01-01', street: 'Weg 1', postalCode: '12345', city: 'Musterstadt', joinDate: '2026-01-01' })).body;
  await admin.patch(`/members/${m.id}/payment-method`, { paymentMethod: 'transfer' });
  if (planId) await admin.post(`/members/${m.id}/fee-assignments`, { feePlanId: planId, validFrom: '2026-01-01', ...extra });
  return m;
}

async function issuedInvoice(memberId: string, cents = 6000) {
  const inv = (await admin.post('/invoices', { memberId, lines: [{ text: 'Beitrag', unitCents: cents }] })).body;
  await admin.post(`/invoices/${inv.id}/issue`, {});
  return inv.id as string;
}

describe('Geld-Korrekturen', () => {
  it('1: lehnt Zahlungen mit Datum in der Zukunft ab und storniert schon gespeicherte, ohne das Journal zu blockieren', async () => {
    const m = await member('Zukunft');
    const today = await orgToday(ctx.db, orgId);
    const inv = await issuedInvoice(m.id);
    const future = await admin.post(`/invoices/${inv}/payments`, { amountCents: 6000, bookedOn: addDays(today, 3), method: 'cash' });
    expect(future.status).toBe(400);
    expect(future.body.type).toContain('future-payment');

    // A future payment stored before this rule: posted on its day, then reversed today.
    await ctx.db.insertInto('allocation').values({ organization_id: orgId, invoice_id: inv, amount_cents: 6000, booked_on: addDays(today, 5), method: 'cash', created_by: null }).execute();
    expect((await admin.get('/ledger/entries?from=2020-01-01&to=2030-12-31')).status).toBe(200);
    const alloc = (await admin.get(`/invoices/${inv}`)).body.allocations[0].id;
    expect((await admin.post(`/allocations/${alloc}/reverse`, {})).status).toBe(200);
    const entries = await admin.get('/ledger/entries?from=2020-01-01&to=2030-12-31');
    expect(entries.status, JSON.stringify(entries.body)).toBe(200);
    const reversal = entries.body.find((e: { source: string }) => e.source === 'allocation_reversal');
    expect(reversal.date ?? reversal.entryDate).toBe(addDays(today, 5));
  });

  it('2: wendet den Familienhöchstbetrag je Zeitraum an, nicht je Lauf', async () => {
    const plan = (await admin.post('/fee-plans', { name: 'Monat', version: { validFrom: '2020-01-01', amountCents: 3000, intervalMonths: 1 } })).body.id;
    const a = await member('Anna', plan);
    const b = await member('Ben', plan);
    const c = await member('Cleo', plan);
    const hh = (await admin.post('/households', { name: 'Geld', payerPersonId: a.personId, memberIds: [a.id, b.id, c.id] })).body;
    await admin.post(`/households/${hh.id}/rules`, { validFrom: '2026-01-01', kind: 'cap', capCents: 6000 });
    const run = await admin.post('/fee-runs', { until: '2026-03-31', issueDate: '2026-01-01' });
    expect(run.status, JSON.stringify(run.body)).toBe(201);
    expect(run.body.households[0].discountCents).toBe(3 * 3000);
    expect(run.body.totals.totalCents).toBe(18000);
    expect((await admin.post(`/fee-runs/${run.body.id}/post`, {})).status).toBe(200);
    const inv = await ctx.db.selectFrom('invoice').select('total_cents').where('kind', '=', 'membership').executeTakeFirstOrThrow();
    expect(inv.total_cents).toBe(18000);
  });

  it('2: nimmt einen durch eine Pause geteilten Jahreszeitraum als einen Zeitraum', async () => {
    const plan = (await admin.post('/fee-plans', { name: 'Jahr', version: { validFrom: '2020-01-01', amountCents: 12000, intervalMonths: 12 } })).body.id;
    const a = await member('Anna', plan);
    const b = await member('Ben', plan);
    const assignment = (await admin.get(`/members/${b.id}/fees`)).body.assignments[0].id;
    expect((await admin.post(`/fee-assignments/${assignment}/adjustments`, { kind: 'pause', startsOn: '2026-04-01', endsOn: '2026-06-30', reason: 'Verletzt' })).status).toBe(201);
    const hh = (await admin.post('/households', { name: 'Geld', payerPersonId: a.personId, memberIds: [a.id, b.id] })).body;
    await admin.post(`/households/${hh.id}/rules`, { validFrom: '2026-01-01', kind: 'cap', capCents: 15000 });
    const run = (await admin.post('/fee-runs', { until: '2026-12-31', issueDate: '2026-01-01' })).body;
    expect(run.members.find((m: { memberId: string }) => m.memberId === b.id).lines.map((l: { amountCents: number }) => l.amountCents)).toEqual([3000, 6000]);
    expect(run.totals.totalCents).toBe(15000);
  });

  it('6: sperrt einen 0-€-Zeitraum nicht, wenn keine Rechnung entsteht', async () => {
    const plan = (await admin.post('/fee-plans', { name: 'Jahr', version: { validFrom: '2020-01-01', amountCents: 12000, intervalMonths: 12 } })).body.id;
    const m = await member('Ehren', plan, { overrideCents: 0, overrideReason: 'Ehrenmitglied' });
    const run = (await admin.post('/fee-runs', { until: '2026-12-31', issueDate: '2026-01-01' })).body;
    expect((await admin.post(`/fee-runs/${run.id}/post`, {})).status).toBe(200);
    expect(await ctx.db.selectFrom('assessment').select('id').where('member_id', '=', m.id).execute()).toHaveLength(0);
    // Still open: the amount can change and a later run bills the period.
    const assignment = (await admin.get(`/members/${m.id}/fees`)).body.assignments[0].id;
    expect((await admin.patch(`/fee-assignments/${assignment}`, { overrideCents: 1000, overrideReason: 'doch zahlend' })).status).toBe(200);
    const again = (await admin.post('/fee-runs', { until: '2026-12-31', issueDate: '2026-01-01' })).body;
    expect(again.totals.totalCents).toBe(1000);
  });

  it('7: lässt gruppenbeschränkte Zugänge nicht an Rechnungen und Mandate ohne Mitglied', async () => {
    const m = await member('Ohne');
    const inv = (await admin.post('/invoices', { memberId: m.id, lines: [{ text: 'Beitrag', unitCents: 6000 }] })).body.id as string;
    await ctx.db.updateTable('invoice').set({ member_id: null }).where('id', '=', inv).execute();
    expect((await admin.post(`/invoices/${inv}/issue`, {})).status).toBe(200);
    await admin.patch('/organization', { creditorId: 'DE98ZZZ09999999999' });
    const mandate = (await admin.post(`/members/${m.id}/mandates`, { signedOn: '2026-01-15', accountHolder: 'Paul Zahler', iban: 'DE89370400440532013000' })).body;
    const payer = await ctx.db.insertInto('person').values({ organization_id: orgId, first_name: 'Paul', last_name: 'Zahler' }).returning('id').executeTakeFirstOrThrow();
    await ctx.db.updateTable('sepa_mandate').set({ person_id: payer.id }).where('id', '=', mandate.id).execute();

    const tennis = (await admin.post('/groups', { name: 'Tennis', shortCode: 'TEN', kind: 'division' })).body.id as string;
    const lead = client(ctx.app, { cookie: await userWithRole(ctx.app, adminCookie, 'Kassenwart', [tennis]) });
    const today = await orgToday(ctx.db, orgId);
    expect((await lead.post(`/invoices/${inv}/payments`, { amountCents: 6000, bookedOn: today, method: 'cash' })).status).toBe(403);
    expect(await ctx.db.selectFrom('allocation').select('id').where('invoice_id', '=', inv).execute()).toHaveLength(0);
    expect((await lead.post(`/mandates/${mandate.id}/revoke`, { reason: 'Test' })).status).toBe(403);
    expect((await admin.post(`/invoices/${inv}/payments`, { amountCents: 6000, bookedOn: today, method: 'cash' })).status).toBe(201);
    expect((await admin.post(`/mandates/${mandate.id}/revoke`, { reason: 'Test' })).status).toBe(200);
  });

  it('11: druckt die Steuer je Satz wie die E-Rechnung', () => {
    const lines = [{ totalCents: 10, taxRate: 19 }, { totalCents: 10, taxRate: 19 }, { totalCents: 500, taxRate: 0 }];
    const taxes = pdfTaxes(lines);
    expect(taxes.get(19)).toBe(vatGroup([{ grossCents: 10 }, { grossCents: 10 }], 19).tax);
    expect(taxes.get(19)).toBe(3);
    expect(taxes.has(0)).toBe(false);
  });

  it('16: die Liste der Läufe nimmt die gespeicherten Summen und rechnet alte Läufe nach', async () => {
    const plan = (await admin.post('/fee-plans', { name: 'Jahr', version: { validFrom: '2020-01-01', amountCents: 12000, intervalMonths: 12 } })).body.id;
    await member('Liste', plan);
    const run = (await admin.post('/fee-runs', { until: '2026-12-31', issueDate: '2026-01-01' })).body;
    const stored = (await ctx.db.selectFrom('fee_run').select('preview').where('id', '=', run.id).executeTakeFirstOrThrow()).preview as { totals?: { totalCents: number }; members: unknown[] };
    expect(stored.totals?.totalCents).toBe(12000);
    // The list reads only the stored totals, not the members.
    await ctx.db.updateTable('fee_run').set({ preview: JSON.stringify({ ...stored, members: [] }) }).where('id', '=', run.id).execute();
    expect((await admin.get('/fee-runs')).body[0].totals.totalCents).toBe(12000);
    // A run stored before totals were kept is computed from its members.
    const { totals: _t, ...old } = stored;
    await ctx.db.updateTable('fee_run').set({ preview: JSON.stringify(old) }).where('id', '=', run.id).execute();
    expect((await admin.get('/fee-runs')).body[0].totals.totalCents).toBe(12000);
  });
});
