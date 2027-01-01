import { asOperator } from '../src/server/club.ts';
import { readFileSync } from 'node:fs';
import { sql } from 'kysely';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { blindIndex, encrypt } from '../src/server/crypto.ts';
import { refreshMemberStatuses } from '../src/server/members/status.ts';
import { client, reset, setupClub, testApp } from './helpers.ts';

// Issue #229: the 36-month rule counts from the last debit. A signature date alone must not expire a mandate.
const ctx = await testApp();
afterAll(() => ctx.close());
beforeEach(() => reset(ctx.db));

const IBAN = 'DE75512108001245126199';
const CID = 'DE98ZZZ09999999999';
const head = 'Mitgliedsnummer;Debitornummer;Kontoinhaber;IBAN;BIC;Mandatsreferenz;Unterschriftsdatum;Gläubiger-ID;Sequenz;Mandatsstatus;Letzte Lastschrift';

async function club() {
  const { cookie } = await setupClub(ctx.app);
  const admin = client(ctx.app, { cookie });
  await admin.patch('/organization', { creditorId: CID, iban: 'DE89370400440532013000', street: 'Sportplatzweg 1', postalCode: '12345', city: 'Musterstadt', prenotificationDays: 1 });
  return admin;
}

/** A member with one mandate written straight into the table, so each case states its dates exactly. */
async function mandate(admin: ReturnType<typeof client>, ref: string, dates: { signedOn: string; lastCollected?: string | null; used: boolean; createdAt?: Date }) {
  const m = (await admin.post('/members', { lastName: ref, firstName: 'Mira', joinDate: '2020-01-01' })).body as { id: string; personId: string };
  const org = await ctx.db.selectFrom('organization').select('id').executeTakeFirstOrThrow();
  await ctx.db.insertInto('sepa_mandate').values({
    organization_id: org.id, person_id: m.personId, reference: ref, signed_on: dates.signedOn, account_holder: 'Mira Test',
    iban_encrypted: encrypt(IBAN), iban_hash: blindIndex(IBAN), iban_last4: IBAN.slice(-4), type: 'recurrent', status: 'active',
    first_collected: dates.used, last_collected_on: dates.lastCollected ?? null, ...(dates.createdAt ? { created_at: dates.createdAt } : {}),
  }).execute();
  return ref;
}

/** A second mandate for a person who already has one: the case a club gets by importing its members twice. */
async function secondMandate(ref: string, forRef: string, dates: { signedOn: string; lastCollected?: string | null; used: boolean }) {
  const first = await ctx.db.selectFrom('sepa_mandate').select(['organization_id', 'person_id']).where('reference', '=', forRef).executeTakeFirstOrThrow();
  await ctx.db.insertInto('sepa_mandate').values({
    organization_id: first.organization_id, person_id: first.person_id, reference: ref, signed_on: dates.signedOn, account_holder: 'Mira Test',
    iban_encrypted: encrypt(IBAN), iban_hash: blindIndex(IBAN), iban_last4: IBAN.slice(-4), type: 'recurrent', status: 'expired',
    first_collected: dates.used, last_collected_on: dates.lastCollected ?? null,
  }).execute();
  return ref;
}

const statusOf = async (ref: string) => (await ctx.db.selectFrom('sepa_mandate').select('status').where('reference', '=', ref).executeTakeFirstOrThrow()).status;

describe('36-Monats-Regel nach der letzten Lastschrift (#229)', () => {
  it('keeps a used mandate whose signature is old but whose last debit is recent', async () => {
    const admin = await club();
    await mandate(admin, 'R-RECENT', { signedOn: '2019-02-01', lastCollected: '2026-06-01', used: true });
    await asOperator(() => refreshMemberStatuses(ctx.appDb));
    expect(await statusOf('R-RECENT')).toBe('active');
  });

  it('expires a used mandate whose last debit is more than 36 months ago, however recent the signature', async () => {
    const admin = await club();
    await mandate(admin, 'R-STALE', { signedOn: '2025-01-01', lastCollected: '2022-05-01', used: true });
    await asOperator(() => refreshMemberStatuses(ctx.appDb));
    expect(await statusOf('R-STALE')).toBe('expired');
  });

  it('keeps a used mandate without a debit date for 36 months from its import, not from the signature', async () => {
    const admin = await club();
    await mandate(admin, 'R-IMPORTED', { signedOn: '2019-02-01', lastCollected: null, used: true, createdAt: new Date() });
    await asOperator(() => refreshMemberStatuses(ctx.appDb));
    expect(await statusOf('R-IMPORTED')).toBe('active');
  });

  it('expires a used mandate without a debit date once the import itself is more than 36 months old', async () => {
    const admin = await club();
    await mandate(admin, 'R-OLD-IMPORT', { signedOn: '2019-02-01', lastCollected: null, used: true, createdAt: new Date('2023-01-01T10:00:00Z') });
    await asOperator(() => refreshMemberStatuses(ctx.appDb));
    expect(await statusOf('R-OLD-IMPORT')).toBe('expired');
  });

  it('expires a never used mandate 36 months after its signature', async () => {
    const admin = await club();
    await mandate(admin, 'R-NEVER', { signedOn: '2023-01-01', lastCollected: null, used: false });
    await mandate(admin, 'R-NEW', { signedOn: '2025-06-01', lastCollected: null, used: false });
    await asOperator(() => refreshMemberStatuses(ctx.appDb));
    expect(await statusOf('R-NEVER')).toBe('expired');
    expect(await statusOf('R-NEW')).toBe('active');
  });
});

describe('Probelauf und Übernahme alter Mandate (#229)', () => {
  it('tells the admin that a used mandate without a debit date counts from the import', async () => {
    const admin = await club();
    await admin.post('/members', { lastName: 'Alt', firstName: 'Ada', joinDate: '2020-01-01', membershipNumber: '1' });
    const csv = [head, `1;;Ada Alt;${IBAN};;CAMPAI-1;01.02.2019;${CID};RCUR;aktiv;`].join('\n');
    const p = (await admin.post('/imports/mandates/preview', { content: csv, source: 'Campai' })).body;
    expect(p.counts, JSON.stringify(p.rows)).toEqual({ create: 1, update: 0, skip: 0, error: 0 });
    expect(p.rows[0].messages.join(' ')).toContain('gilt das Mandat ab dem Import als genutzt');
  });

  it('imports a used mandate with its debit date, and the rule then uses that date', async () => {
    const admin = await club();
    await admin.post('/members', { lastName: 'Alt', firstName: 'Ada', joinDate: '2020-01-01', membershipNumber: '1' });
    await admin.post('/members', { lastName: 'Bo', firstName: 'Bo', joinDate: '2020-01-01', membershipNumber: '2' });
    const csv = [
      head,
      `1;;Ada Alt;${IBAN};;CAMPAI-1;01.02.2019;${CID};RCUR;aktiv;01.03.2026`,
      `2;;Bo Bo;${IBAN};;CAMPAI-2;01.02.2019;${CID};RCUR;aktiv;01.03.2022`,
    ].join('\n');
    const p = (await admin.post('/imports/mandates/preview', { content: csv, source: 'Campai' })).body;
    const run = await admin.post('/imports/mandates', { content: csv, source: 'Campai', planHash: p.planHash });
    expect(run.status, JSON.stringify(run.body)).toBe(201);
    await asOperator(() => refreshMemberStatuses(ctx.appDb));
    expect(await statusOf('CAMPAI-1')).toBe('active');
    expect(await statusOf('CAMPAI-2')).toBe('expired');
  });
});

/** What the old nightly rule did: expire on the signature date, logged as the system. */
async function expireAsNightlyJob(ref: string) {
  await ctx.db.updateTable('sepa_mandate').set({ status: 'expired' }).where('reference', '=', ref).execute();
  const m = await ctx.db.selectFrom('sepa_mandate').select(['id', 'organization_id']).where('reference', '=', ref).executeTakeFirstOrThrow();
  await ctx.db.insertInto('audit_event').values({ organization_id: m.organization_id, actor_label: 'System', action: 'mandate.expired', entity_type: 'sepa_mandate', entity_id: m.id, diff: null }).execute();
}

describe('Migration 0150: Mandate zurückholen, die die alte Regel abgelaufen hat', () => {
  it('restores only rule-expired mandates within 36 months of their last use, and logs it', async () => {
    const admin = await club();
    await mandate(admin, 'R-BACK', { signedOn: '2019-02-01', lastCollected: '2026-06-01', used: true });
    await mandate(admin, 'R-GONE', { signedOn: '2019-02-01', lastCollected: '2022-01-01', used: true });
    await mandate(admin, 'R-REVOKED', { signedOn: '2019-02-01', lastCollected: '2026-06-01', used: true });
    for (const ref of ['R-BACK', 'R-GONE']) await expireAsNightlyJob(ref);
    await ctx.db.updateTable('sepa_mandate').set({ status: 'revoked' }).where('reference', '=', 'R-REVOKED').execute();

    await sql.raw(readFileSync(new URL('../migrations/0150_mandate_expiry_by_last_use.sql', import.meta.url), 'utf8')).execute(ctx.db);

    expect(await statusOf('R-BACK')).toBe('active');
    expect(await statusOf('R-GONE')).toBe('expired');
    expect(await statusOf('R-REVOKED')).toBe('revoked');
    const back = await ctx.db.selectFrom('sepa_mandate').select('id').where('reference', '=', 'R-BACK').executeTakeFirstOrThrow();
    const logged = await ctx.db.selectFrom('audit_event').select(['actor_label', 'action']).where('entity_id', '=', back.id).where('action', '=', 'mandate.reactivated').execute();
    expect(logged).toEqual([{ actor_label: 'System', action: 'mandate.reactivated' }]);
  });

  // Issue #242: a club that imported its members twice has several expired mandates per person. Restoring all
  // of them breaks `sepa_mandate_one_active`, and a failed migration blocks every later one.
  it('restores only the mandate last used when a person has several, and says so in the audit entry', async () => {
    const admin = await club();
    await mandate(admin, 'R-OLD', { signedOn: '2019-02-01', lastCollected: '2026-03-01', used: true });
    await secondMandate('R-NEW', 'R-OLD', { signedOn: '2020-02-01', lastCollected: '2026-06-01', used: true });
    for (const ref of ['R-OLD', 'R-NEW']) await expireAsNightlyJob(ref);

    await sql.raw(readFileSync(new URL('../migrations/0150_mandate_expiry_by_last_use.sql', import.meta.url), 'utf8')).execute(ctx.db);

    expect(await statusOf('R-NEW')).toBe('active');
    expect(await statusOf('R-OLD')).toBe('expired');
    const kept = await ctx.db.selectFrom('sepa_mandate').select('id').where('reference', '=', 'R-NEW').executeTakeFirstOrThrow();
    const logged = await ctx.db.selectFrom('audit_event').select('diff').where('entity_id', '=', kept.id).where('action', '=', 'mandate.reactivated').executeTakeFirstOrThrow();
    expect(JSON.stringify(logged.diff)).toContain('zuletzt benutzte');
  });

  it('leaves a person alone who already has an active mandate', async () => {
    const admin = await club();
    await mandate(admin, 'R-LIVE', { signedOn: '2024-02-01', lastCollected: '2026-06-01', used: true });
    await secondMandate('R-PAST', 'R-LIVE', { signedOn: '2019-02-01', lastCollected: '2026-03-01', used: true });
    await expireAsNightlyJob('R-PAST');

    await sql.raw(readFileSync(new URL('../migrations/0150_mandate_expiry_by_last_use.sql', import.meta.url), 'utf8')).execute(ctx.db);

    expect(await statusOf('R-LIVE')).toBe('active');
    expect(await statusOf('R-PAST')).toBe('expired');
  });
});

describe('Datum der letzten Lastschrift nachtragen (#229)', () => {
  const idOf = async (ref: string) => (await ctx.db.selectFrom('sepa_mandate').select('id').where('reference', '=', ref).executeTakeFirstOrThrow()).id;
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(new Date());
  const yearsAgo = (n: number) => { const d = new Date(); d.setFullYear(d.getFullYear() - n); return d.toISOString().slice(0, 10); };

  it('brings an expired mandate back when its last debit is within 36 months, and keeps the date as imported history', async () => {
    const admin = await club();
    await mandate(admin, 'R-EXP', { signedOn: '2019-02-01', lastCollected: '2022-05-01', used: true });
    await asOperator(() => refreshMemberStatuses(ctx.appDb));
    expect(await statusOf('R-EXP')).toBe('expired');

    const date = yearsAgo(1);
    const res = await admin.post(`/mandates/${await idOf('R-EXP')}/last-collected`, { date });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body).toMatchObject({ status: 'active', lastCollectedOn: date });
    const row = await ctx.db.selectFrom('sepa_mandate').select(['imported_last_collected_on', 'imported_first_collected']).where('reference', '=', 'R-EXP').executeTakeFirstOrThrow();
    expect(row).toEqual({ imported_last_collected_on: date, imported_first_collected: true });
    await asOperator(() => refreshMemberStatuses(ctx.appDb));
    expect(await statusOf('R-EXP')).toBe('active');
  });

  it('keeps an expired mandate expired when the entered date is itself older than 36 months', async () => {
    const admin = await club();
    await mandate(admin, 'R-OLD', { signedOn: '2018-02-01', lastCollected: '2019-05-01', used: true });
    await asOperator(() => refreshMemberStatuses(ctx.appDb));
    const res = await admin.post(`/mandates/${await idOf('R-OLD')}/last-collected`, { date: yearsAgo(5) });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('expired');
  });

  it('adds the date to an active mandate that was taken over without one', async () => {
    const admin = await club();
    await mandate(admin, 'R-NODATE', { signedOn: '2020-02-01', lastCollected: null, used: true, createdAt: new Date() });
    const date = yearsAgo(2);
    const res = await admin.post(`/mandates/${await idOf('R-NODATE')}/last-collected`, { date });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'active', lastCollectedOn: date });
  });

  it('never moves the last use backwards past a debit OpenVerein already made', async () => {
    const admin = await club();
    await mandate(admin, 'R-LATER', { signedOn: '2020-02-01', lastCollected: '2026-03-01', used: true });
    const res = await admin.post(`/mandates/${await idOf('R-LATER')}/last-collected`, { date: yearsAgo(2) });
    expect(res.status).toBe(200);
    expect(res.body.lastCollectedOn).toBe('2026-03-01');
  });

  it('refuses a date before the signature, a date in the future, and one-off mandates', async () => {
    const admin = await club();
    await mandate(admin, 'R-SIG', { signedOn: '2020-02-01', lastCollected: null, used: true });
    const before = await admin.post(`/mandates/${await idOf('R-SIG')}/last-collected`, { date: '2019-12-31' });
    expect(before.status).toBe(400);
    const future = await admin.post(`/mandates/${await idOf('R-SIG')}/last-collected`, { date: '2999-01-01' });
    expect(future.status).toBe(400);
    await ctx.db.updateTable('sepa_mandate').set({ type: 'one_off' }).where('reference', '=', 'R-SIG').execute();
    const oneOff = await admin.post(`/mandates/${await idOf('R-SIG')}/last-collected`, { date: today() });
    expect(oneOff.status).toBe(409);
  });
});
