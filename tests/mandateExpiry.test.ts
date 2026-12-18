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

const statusOf = async (ref: string) => (await ctx.db.selectFrom('sepa_mandate').select('status').where('reference', '=', ref).executeTakeFirstOrThrow()).status;

describe('36-Monats-Regel nach der letzten Lastschrift (#229)', () => {
  it('keeps a used mandate whose signature is old but whose last debit is recent', async () => {
    const admin = await club();
    await mandate(admin, 'R-RECENT', { signedOn: '2019-02-01', lastCollected: '2026-06-01', used: true });
    await refreshMemberStatuses(ctx.db);
    expect(await statusOf('R-RECENT')).toBe('active');
  });

  it('expires a used mandate whose last debit is more than 36 months ago, however recent the signature', async () => {
    const admin = await club();
    await mandate(admin, 'R-STALE', { signedOn: '2025-01-01', lastCollected: '2022-05-01', used: true });
    await refreshMemberStatuses(ctx.db);
    expect(await statusOf('R-STALE')).toBe('expired');
  });

  it('keeps a used mandate without a debit date for 36 months from its import, not from the signature', async () => {
    const admin = await club();
    await mandate(admin, 'R-IMPORTED', { signedOn: '2019-02-01', lastCollected: null, used: true, createdAt: new Date() });
    await refreshMemberStatuses(ctx.db);
    expect(await statusOf('R-IMPORTED')).toBe('active');
  });

  it('expires a used mandate without a debit date once the import itself is more than 36 months old', async () => {
    const admin = await club();
    await mandate(admin, 'R-OLD-IMPORT', { signedOn: '2019-02-01', lastCollected: null, used: true, createdAt: new Date('2023-01-01T10:00:00Z') });
    await refreshMemberStatuses(ctx.db);
    expect(await statusOf('R-OLD-IMPORT')).toBe('expired');
  });

  it('expires a never used mandate 36 months after its signature', async () => {
    const admin = await club();
    await mandate(admin, 'R-NEVER', { signedOn: '2023-01-01', lastCollected: null, used: false });
    await mandate(admin, 'R-NEW', { signedOn: '2025-06-01', lastCollected: null, used: false });
    await refreshMemberStatuses(ctx.db);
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
    await refreshMemberStatuses(ctx.db);
    expect(await statusOf('CAMPAI-1')).toBe('active');
    expect(await statusOf('CAMPAI-2')).toBe('expired');
  });
});

describe('Migration 0150: Mandate zurückholen, die die alte Regel abgelaufen hat', () => {
  it('restores only rule-expired mandates within 36 months of their last use, and logs it', async () => {
    const admin = await club();
    await mandate(admin, 'R-BACK', { signedOn: '2019-02-01', lastCollected: '2026-06-01', used: true });
    await mandate(admin, 'R-GONE', { signedOn: '2019-02-01', lastCollected: '2022-01-01', used: true });
    await mandate(admin, 'R-REVOKED', { signedOn: '2019-02-01', lastCollected: '2026-06-01', used: true });
    // What the old nightly rule did: expire on the signature date, logged as the system.
    for (const ref of ['R-BACK', 'R-GONE']) {
      await ctx.db.updateTable('sepa_mandate').set({ status: 'expired' }).where('reference', '=', ref).execute();
      const m = await ctx.db.selectFrom('sepa_mandate').select(['id', 'organization_id']).where('reference', '=', ref).executeTakeFirstOrThrow();
      await ctx.db.insertInto('audit_event').values({ organization_id: m.organization_id, actor_label: 'System', action: 'mandate.expired', entity_type: 'sepa_mandate', entity_id: m.id, diff: null }).execute();
    }
    await ctx.db.updateTable('sepa_mandate').set({ status: 'revoked' }).where('reference', '=', 'R-REVOKED').execute();

    await sql.raw(readFileSync(new URL('../migrations/0150_mandate_expiry_by_last_use.sql', import.meta.url), 'utf8')).execute(ctx.db);

    expect(await statusOf('R-BACK')).toBe('active');
    expect(await statusOf('R-GONE')).toBe('expired');
    expect(await statusOf('R-REVOKED')).toBe('revoked');
    const back = await ctx.db.selectFrom('sepa_mandate').select('id').where('reference', '=', 'R-BACK').executeTakeFirstOrThrow();
    const logged = await ctx.db.selectFrom('audit_event').select(['actor_label', 'action']).where('entity_id', '=', back.id).where('action', '=', 'mandate.reactivated').execute();
    expect(logged).toEqual([{ actor_label: 'System', action: 'mandate.reactivated' }]);
  });
});
