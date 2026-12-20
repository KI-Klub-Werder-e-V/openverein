import { sql } from 'kysely';
import { appendFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { replayErasures } from '../src/server/gdpr/service.ts';
import { config } from '../src/server/config.ts';
import { client, reset, setupClub, testApp, userWithRole } from './helpers.ts';

config.filesDir = await mkdtemp(join(tmpdir(), 'ov-privacy-'));
const ctx = await testApp();
afterAll(() => ctx.close());

let admin: ReturnType<typeof client>;
let cookie: string;
beforeEach(async () => {
  await reset(ctx.db);
  cookie = (await setupClub(ctx.app)).cookie;
  admin = client(ctx.app, { cookie });
  await admin.patch('/organization', { street: 'Platz 1', postalCode: '12345', city: 'Musterstadt' });
});

const formerMember = async (lastName = 'Zahler') => {
  const m = (await admin.post('/members', { lastName, firstName: 'Paula', email: `${lastName.toLowerCase()}@example.org`, street: 'Weg 1', postalCode: '12345', city: 'Musterstadt', joinDate: '2015-01-01' })).body;
  return (await admin.post(`/members/${m.id}/resign`, { noticeDate: '2020-09-01', exitDate: '2020-12-31' })).body;
};

describe('privacy', () => {
  it('records consent and its withdrawal, which unsubscribes from the newsletter', async () => {
    const m = await formerMember();
    const c = await admin.post(`/persons/${m.personId}/consents`, { purpose: 'newsletter', source: 'paper', textVersion: 'Aufnahmeantrag 2024' });
    expect(c.status, JSON.stringify(c.body)).toBe(201);
    expect((await admin.post(`/persons/${m.personId}/consents`, { purpose: 'newsletter', source: 'paper' })).status).toBe(409); // one live consent per purpose
    expect((await admin.post(`/consents/${c.body.id}/withdraw`, { source: 'portal' })).body.withdrawnSource).toBe('portal');
    expect(await ctx.db.selectFrom('suppression').select('reason').execute()).toEqual([{ reason: 'unsubscribe' }]);
    // Someone else with the same address: a new opt-in does not lift the unsubscribe (it may be theirs).
    const twin = (await admin.post('/members', { lastName: 'Zwilling', firstName: 'Zoe', email: 'zahler@example.org', joinDate: '2020-01-01' })).body;
    await admin.post(`/persons/${m.personId}/consents`, { purpose: 'newsletter', source: 'form' });
    expect(await ctx.db.selectFrom('suppression').select('reason').execute()).toEqual([{ reason: 'unsubscribe' }]);
    // The address alone again: the fresh opt-in ends the unsubscribe.
    await ctx.db.updateTable('person').set({ email: null }).where('id', '=', twin.personId).execute();
    const live = (await admin.get(`/persons/${m.personId}/privacy`)).body.consents.find((x: { purpose: string; withdrawnAt: string | null }) => x.purpose === 'newsletter' && !x.withdrawnAt);
    await admin.post(`/consents/${live.id}/withdraw`, { source: 'portal' });
    await admin.post(`/persons/${m.personId}/consents`, { purpose: 'newsletter', source: 'paper' });
    expect(await ctx.db.selectFrom('suppression').select('reason').execute()).toEqual([]);
  });

  it('refuses to anonymise with open items or a hold, then anonymises, keeps the invoice snapshot and survives a restore', async () => {
    const m = await formerMember();
    expect(m.status, JSON.stringify(m)).toBe('former');
    const inv = (await admin.post('/invoices', { memberId: m.id, lines: [{ text: 'Beitrag', unitCents: 6000 }] })).body;
    await admin.post(`/invoices/${inv.id}/issue`, {});
    const blocked = await admin.post(`/persons/${m.personId}/anonymise`, {});
    expect(blocked.status, JSON.stringify(blocked.body)).toBe(409);
    expect(blocked.body.blockers.join(' ')).toMatch(/Rechnung .* ist noch offen/);
    await admin.post(`/invoices/${inv.id}/payments`, { amountCents: 6000, bookedOn: '2026-01-05', method: 'cash' });
    await admin.put(`/persons/${m.personId}/legal-hold`, { reason: 'Rechtsstreit Hallenschaden' });
    expect((await admin.post(`/persons/${m.personId}/anonymise`, {})).body.blockers).toEqual(['Löschsperre: Rechtsstreit Hallenschaden']);
    await admin.put(`/persons/${m.personId}/legal-hold`, { reason: null });

    // Roadmap S20: anonymising leaves the books as they were (EÜR and journal totals).
    const books = async () => ({
      euer: (await admin.get('/ledger/reports/euer?from=2026-01-01&to=2026-12-31')).body,
      journal: await ctx.db.selectFrom('journal_line').select([sql<string>`sum(debit_cents)`.as('d'), sql<string>`sum(credit_cents)`.as('c'), sql<number>`count(*)::int`.as('n')]).executeTakeFirstOrThrow(),
    });
    const before = await books();
    expect(before.journal.n).toBeGreaterThan(0);
    const done = await admin.post(`/persons/${m.personId}/anonymise`, {});
    expect(done.status, JSON.stringify(done.body)).toBe(200);
    expect(await books()).toEqual(before);
    const p = await ctx.db.selectFrom('person').selectAll().where('id', '=', m.personId).executeTakeFirstOrThrow();
    expect([p.first_name, p.last_name, p.email, p.street]).toEqual([null, 'Anonymisiert', null, null]);
    // Audit entries about the person keep the action, not the values.
    const diffs = await ctx.db.selectFrom('audit_event').select('diff').where('entity_id', 'in', [m.personId, m.id]).execute();
    expect(diffs.every((d) => d.diff === null)).toBe(true);
    const snapshot = (await ctx.db.selectFrom('invoice').select('recipient').where('id', '=', inv.id).executeTakeFirstOrThrow()).recipient as { recipient: { lines: string[] } };
    expect(snapshot.recipient.lines.join(' ')).toContain('Zahler');

    // Restore of an older backup: the person is back, the erasure log replays.
    await ctx.db.updateTable('person').set({ last_name: 'Zahler', anonymised_at: null }).where('id', '=', m.personId).execute();
    await appendFile(join(config.filesDir, 'erasure-log.jsonl'), '{"o": "kaputt\n');
    const warnings: string[] = [];
    expect(await replayErasures(ctx.db, { warn: (w) => warnings.push(w) })).toBe(1);
    expect(warnings).toHaveLength(1);
    expect((await ctx.db.selectFrom('person').select('last_name').where('id', '=', m.personId).executeTakeFirstOrThrow()).last_name).toBe('Anonymisiert');
  });

  it('exports what is stored about a person and lists former members due for erasure', async () => {
    const m = await formerMember('Export');
    await admin.post(`/persons/${m.personId}/consents`, { purpose: 'photos', source: 'paper' });
    const res = await ctx.app.inject({ url: `/api/v1/persons/${m.personId}/export`, headers: { cookie } });
    expect(res.statusCode).toBe(200);
    const z = res.rawPayload;
    const nameLen = z.readUInt16LE(26);
    expect(z.subarray(30, 30 + nameLen).toString()).toBe('daten.json');
    const json = JSON.parse(inflateRawSync(z.subarray(30 + nameLen, 30 + nameLen + z.readUInt32LE(18))).toString());
    expect(json.Stammdaten[0].Nachname).toBe('Export');
    expect(json.Einwilligungen).toHaveLength(1);
    expect(json.Mitgliedschaften[0].Status).toBe('former');

    const review = (await admin.get('/privacy/review')).body;
    expect(review.items.map((i: { name: string }) => i.name)).toEqual(['Export, Paula']);
  });

  it('anonymises a donor whose donation is on a valid receipt, keeps the receipt, and lets only admins export', async () => {
    const accounts = (await admin.get('/ledger/accounts')).body as { id: string; number: string }[];
    const acc = (n: string) => accounts.find((a) => a.number === n)!.id;
    const d = await admin.post('/donations', { donor: { lastName: 'Spender', firstName: 'Sina', street: 'Weg 2', postalCode: '12345', city: 'Musterstadt' }, date: '2026-03-05', amountCents: 25000, moneyAccountId: acc('1100'), incomeAccountId: acc('4100'), note: 'per Brief zugesagt' });
    expect(d.status, JSON.stringify(d.body)).toBe(201);
    await admin.put('/donations/settings', { kind: 'freistellung', office: 'Musterstadt', taxNumber: '12/345/67890', date: `${new Date().getFullYear() - 1}-05-01`, period: '2021–2023', purposes: 'des Sports (§ 52 Abs. 2 Satz 1 Nr. 21 AO)', signer: 'Erika Mustermann, Kassenwartin', machineNotifiedOn: null });
    const receipt = await admin.post('/donation-receipts', { personId: d.body.personId, donationIds: [d.body.id] });
    expect(receipt.status, JSON.stringify(receipt.body)).toBe(201);

    // Only a club-wide admin gets the complete Art. 15 export.
    const tax = await userWithRole(ctx.app, cookie, 'Steuerberatung');
    expect((await ctx.app.inject({ url: `/api/v1/persons/${d.body.personId}/export`, headers: { cookie: tax } })).statusCode).toBe(403);

    const done = await admin.post(`/persons/${d.body.personId}/anonymise`, {});
    expect(done.status, JSON.stringify(done.body)).toBe(200);
    const row = await ctx.db.selectFrom('donation').select(['note', 'amount_cents']).where('id', '=', d.body.id).executeTakeFirstOrThrow();
    expect([row.note, Number(row.amount_cents)]).toEqual([null, 25000]);
    expect((await ctx.db.selectFrom('donation_receipt').select('status').where('id', '=', receipt.body.id).executeTakeFirstOrThrow()).status).toBe('issued');
    // The trigger still freezes everything else on a receipted donation.
    await expect(ctx.db.updateTable('donation').set({ amount_cents: 1 }).where('id', '=', d.body.id).execute()).rejects.toThrow(/receipt/);
  });

  it('keeps idempotency keys through an anonymisation, so a retry is not booked twice', async () => {
    const m = await formerMember('Retry');
    const key = 'retry-key-0001';
    const create = () => ctx.app.inject({ method: 'POST', url: '/api/v1/invoices', headers: { cookie, 'idempotency-key': key }, payload: { memberId: m.id, lines: [{ text: 'Beitrag', unitCents: 6000 }] } });
    expect((await create()).statusCode).toBe(201);
    const count = async () => (await ctx.db.selectFrom('invoice').select('id').execute()).length;
    const before = await count();
    const other = await formerMember('Andere');
    expect((await admin.post(`/persons/${other.personId}/anonymise`, {})).status).toBe(200);
    const again = await create();
    expect(again.statusCode, again.body).toBe(409);
    expect(again.json().type).toMatch(/idempotency-already-done$/);
    expect(await count()).toBe(before);
  });

  it('names every free-text column of person-linked tables in the erasure, and clears loan notes, hours and fee reasons', async () => {
    const { ERASURE_FREE_TEXT } = await import('../src/server/gdpr/service.ts');
    // Same net as the Art. 15 check: tables that point at a person or member, plus the person itself, plus tables one
    // foreign key further (fee_adjustment hangs off fee_assignment, not off the member).
    const cols = (await sql<{ c: string }>`
      with linked as (select table_name as t from information_schema.columns where table_schema = 'public' and column_name in ('person_id', 'member_id', 'recipient_person_id', 'payer_person_id') union select 'person'),
      hop as (select tc.table_name as t from information_schema.table_constraints tc
        join information_schema.constraint_column_usage u on u.constraint_schema = tc.constraint_schema and u.constraint_name = tc.constraint_name
        where tc.constraint_type = 'FOREIGN KEY' and tc.table_schema = 'public' and u.table_name in (select t from linked))
      select distinct c.table_name || '.' || c.column_name as c from information_schema.columns c
      join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name and t.table_type = 'BASE TABLE'
      where c.table_schema = 'public' and c.data_type in ('text', 'character varying') and c.column_name ~ '(note|text|reason|comment|description|remark|message|body|subject)'
        and c.table_name in (select t from linked union select t from hop)`.execute(ctx.db)).rows.map((r) => r.c);
    expect(cols.filter((c) => !(c in ERASURE_FREE_TEXT))).toEqual([]);

    const m = (await admin.post('/members', { lastName: 'Leiher', firstName: 'Lea', joinDate: '2015-01-01' })).body;
    const item = (await admin.post('/inventory', { name: 'Ball', quantity: 1 })).body;
    expect((await admin.post(`/inventory/${item.id}/loans`, { memberId: m.id, lentOn: '2020-03-01', note: 'Lea hat Knieprobleme' })).status).toBe(201);
    await admin.post(`/inventory/loans/${(await ctx.db.selectFrom('inventory_loan').select('id').executeTakeFirstOrThrow()).id}/return`, { returnedOn: '2020-04-01' });
    expect((await admin.post('/work-hours/entries', { memberId: m.id, workedOn: '2020-05-01', hours: 2, text: 'Lea beim Arzt vertreten' })).status).toBe(201);
    const plan = await admin.post('/fee-plans', { name: 'Erwachsene', version: { validFrom: '2015-01-01', amountCents: 12000, intervalMonths: 12 } });
    const fa = await admin.post(`/members/${m.id}/fee-assignments`, { feePlanId: plan.body.id, validFrom: '2015-01-01', overrideCents: 0, overrideReason: 'arbeitslos' });
    expect(fa.status).toBe(201);
    const pause = { organization_id: (await ctx.db.selectFrom('organization').select('id').executeTakeFirstOrThrow()).id, assignment_id: fa.body.id, kind: 'pause', starts_on: '2019-01-01', ends_on: '2019-06-30', reason: 'Chemotherapie' };
    await ctx.db.insertInto('fee_adjustment').values(pause as never).execute();
    await admin.post(`/members/${m.id}/resign`, { noticeDate: '2020-09-01', exitDate: '2020-12-31' });
    const done = await admin.post(`/persons/${m.personId}/anonymise`, {});
    expect(done.status, JSON.stringify(done.body)).toBe(200);
    expect(await ctx.db.selectFrom('inventory_loan').select('note').execute()).toEqual([{ note: null }]);
    expect((await ctx.db.selectFrom('work_hour_entry').select('text').executeTakeFirstOrThrow()).text).toBe('Anonymisiert');
    expect((await ctx.db.selectFrom('fee_assignment').select('override_reason').executeTakeFirstOrThrow()).override_reason).toBe('Anonymisiert');
    expect(await ctx.db.selectFrom('fee_adjustment').select(['reason', 'starts_on', 'ends_on']).execute()).toEqual([{ reason: 'Anonymisiert', starts_on: '2019-01-01', ends_on: '2019-06-30' }]);
  });
});
