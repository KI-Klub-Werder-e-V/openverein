import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { addBusinessDays } from '../src/server/sepa/pain.ts';
import { syncAllocations } from '../src/server/ledger/service.ts';
import { sql } from 'kysely';
import { client, reset, setupClub, testApp, userWithRole } from './helpers.ts';

const ctx = await testApp();
afterAll(() => ctx.close());
let admin: ReturnType<typeof client>;
let adminCookie: string;
let accountId: string;
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(new Date());
const HEAD = 'Buchungstag;Valuta;Verwendungszweck;Beguenstigter/Zahlungspflichtiger;Kontonummer/IBAN;Betrag;Kundenreferenz (End-to-End)';
const IBANS = ['DE02120300000000202051', 'DE75512108001245126199', 'DE89370400440532013000'];
/** `n` calendar days before `date` (addBusinessDays does not count backwards). */
const before = (date: string, n: number) => new Date(Date.parse(`${date}T12:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);
const eur = (cents: number) => (cents / 100).toFixed(2).replace('.', ',');

beforeEach(async () => {
  await reset(ctx.db);
  adminCookie = (await setupClub(ctx.app)).cookie;
  admin = client(ctx.app, { cookie: adminCookie });
  await admin.patch('/organization', { creditorId: 'DE98ZZZ09999999999', iban: 'DE89370400440532013000', street: 'Sportplatzweg 1', postalCode: '12345', city: 'Musterstadt', prenotificationDays: 1 });
  accountId = (await admin.post('/bank-accounts', { name: 'Vereinskonto', iban: 'DE89370400440532013000', bic: 'COBADEFFXXX', openingDate: '2026-01-01', openingBalanceCents: 0 })).body.id;
});

async function debitor(name: string, iban: string, cents: number) {
  const m = (await admin.post('/members', { lastName: name, firstName: 'Test', joinDate: '2024-01-01' })).body;
  await admin.patch(`/members/${m.id}/payment-method`, { paymentMethod: 'direct_debit' });
  await admin.post(`/members/${m.id}/mandates`, { signedOn: '2024-01-15', accountHolder: `Test ${name}`, iban });
  const inv = await admin.post('/invoices', { memberId: m.id, dueDate: today(), lines: [{ text: 'Beitrag', unitCents: cents }] });
  await admin.post(`/invoices/${inv.body.id}/issue`, {});
  return inv.body.id as string;
}

/** A submitted debit file with three items (10, 20 and 30 euros); the first one is the one a bank may send back. */
async function einzug() {
  const ids: string[] = [];
  for (let i = 0; i < 3; i++) ids.push(await debitor(`Zahler${i}`, IBANS[i]!, 1000 * (i + 1)));
  const date = addBusinessDays(today(), 3);
  const run = (await admin.post('/collection-runs', { bankAccountId: accountId, collectionDate: date, invoiceIds: ids })).body;
  await admin.get(`/collection-runs/${run.id}/files/1`);
  await admin.post(`/collection-runs/${run.id}/submitted`, {});
  const full = (await admin.get(`/collection-runs/${run.id}`)).body;
  const first = full.items.find((i: { amountCents: number }) => i.amountCents === 1000) as { endToEndId: string };
  return { run: full, ids, date, fileId: await fileId(run.id), sum: 6000, first, firstInvoice: ids[0]! };
}
async function fileId(runId: string) {
  return (await ctx.db.selectFrom('collection_file').select('id').where('run_id', '=', runId).executeTakeFirstOrThrow()).id;
}
const csv = (rows: string[]) => admin.post(`/bank-accounts/${accountId}/imports`, { format: 'csv', content: [HEAD, ...rows].join('\n') });
const credit = (booked: string, value: string, cents: number) => `${booked};${value};DATUM 17.12.2026, 10.01 UHR ANZAHL 3;SPARKASSE;DE00000000000000000000;${eur(cents)};`;
const ret = (date: string, cents: number, e2e: string) => `${date};${date};RÜCKLASTSCHRIFT AM04;ZAHLER;DE02120300000000202051;-${eur(cents)};${e2e}`;
const statuses = async (ids: string[]) => Promise.all(ids.map(async (id) => (await admin.get(`/invoices/${id}`)).body.status as string));
const e2eCredit = (date: string, cents: number, e2e: string) => `${date};${date};EINZUG;ZAHLER;DE02120300000000202051;${eur(cents)};${e2e}`;
/** Ledger money accounts against the matched bank movements, after a sync. */
async function balances() {
  await syncAllocations(ctx.db, (await ctx.db.selectFrom('organization').select('id').executeTakeFirstOrThrow()).id);
  const r = await sql<{ bank: number; journal: number }>`select
    (select coalesce(sum(amount_cents), 0)::int from bank_transaction where status = 'matched') as bank,
    (select coalesce(sum(l.debit_cents - l.credit_cents), 0)::int from journal_line l join ledger_account a on a.id = l.account_id where a.kind = 'money') as journal`.execute(ctx.db);
  return r.rows[0]!;
}
const openTx = async () => ((await admin.get('/bank-transactions')).body as { id: string; amountCents: number }[]);

describe('Sammelgutschrift einer Einzugsdatei (Sparkasse bucht vor dem Einzugstag)', () => {
  it('matches when the value date falls on the collection date although the booking date lies before it', async () => {
    const { ids, date, sum } = await einzug();
    const r = await csv([credit(before(date, 3), date, sum)]);
    expect(r.body).toMatchObject({ imported: 1, autoMatched: 1 });
    expect(await statuses(ids)).toEqual(['paid', 'paid', 'paid']);
  });

  it('does not match when neither date is in the window', async () => {
    const { ids, date, sum } = await einzug();
    const r = await csv([credit(before(date, 3), before(date, 3), sum)]);
    expect(r.body).toMatchObject({ imported: 1, autoMatched: 0 });
    expect(await statuses(ids)).toEqual(['open', 'open', 'open']);
  });

  it('settles the credit and recognises the return from the same import, whatever the order of the dates', async () => {
    const { ids, date, sum, first } = await einzug();
    const r = await csv([credit(before(date, 3), date, sum), ret(addBusinessDays(date, 2), 1000, first.endToEndId)]);
    expect(r.body).toMatchObject({ imported: 2, autoMatched: 1, returns: 1 });
    expect(await statuses(ids)).toEqual(['open', 'paid', 'paid']);
  });

  it('matches a credit for the whole file after the return, and books the returned item on the credit and its return', async () => {
    const { ids, date, first } = await einzug();
    const returnDay = addBusinessDays(date, 2);
    await csv([ret(returnDay, 1000, first.endToEndId)]);
    const r = await csv([credit(date, date, 6000)]);
    expect(r.body).toMatchObject({ imported: 1, autoMatched: 1 });
    expect(await statuses(ids)).toEqual(['open', 'paid', 'paid']);
    // The returned item's payment sits in the credit's period and is reversed on the day of the return debit.
    const rows = await ctx.db.selectFrom('allocation').select(['status', 'amount_cents', 'booked_on', 'reversed_at']).orderBy('amount_cents').execute();
    expect(rows.map((a) => `${a.status}:${a.amount_cents}:${a.booked_on}`)).toEqual([`reversed:1000:${date}`, `confirmed:2000:${date}`, `confirmed:3000:${date}`]);
    expect(rows[0]!.reversed_at!.toISOString().slice(0, 10)).toBe(returnDay);
    // The ledger follows: three payments, one reversal, and the invoice stays open.
    await syncAllocations(ctx.db, (await ctx.db.selectFrom('organization').select('id').executeTakeFirstOrThrow()).id);
    const entries = await ctx.db.selectFrom('journal_entry').select(['source', 'reverses_id']).execute();
    expect(entries.filter((e) => e.source === 'allocation' && !e.reverses_id)).toHaveLength(3);
    expect(entries.filter((e) => e.reverses_id)).toHaveLength(1);
    expect((await admin.get(`/invoices/${ids[0]}`)).body.status).toBe('open');
  });

  it('does not match the items left alone: with a return debit of its own the bank moved less than that', async () => {
    const { ids, date, first } = await einzug();
    await csv([ret(date, 1000, first.endToEndId)]);
    const r = await csv([credit(date, date, 5000)]);
    expect(r.body).toMatchObject({ imported: 1, autoMatched: 0 });
    expect(await statuses(ids)).toEqual(['open', 'open', 'open']);
    expect(await ctx.db.selectFrom('allocation').select('id').execute()).toHaveLength(0);
    // Not by hand either.
    const [tx] = await openTx();
    const res = await admin.post(`/bank-transactions/${tx!.id}/collection`, { fileId: await fileId((await ctx.db.selectFrom('collection_file').select('run_id').executeTakeFirstOrThrow()).run_id) });
    expect(res.status).toBe(409);
    expect(res.body.type).toContain('amount-mismatch');
  });

  it('books the returned item only once when a settlement is undone and made again', async () => {
    const { ids, date, fileId: file, first } = await einzug();
    await csv([credit(before(date, 30), before(date, 30), 6000), ret(addBusinessDays(date, 2), 1000, first.endToEndId)]);
    const c = (await openTx()).find((t) => t.amountCents > 0)!;
    expect((await admin.post(`/bank-transactions/${c.id}/collection`, { fileId: file })).status).toBe(200);
    expect((await admin.post(`/bank-transactions/${c.id}/unmatch`, {})).status).toBe(200);
    expect((await admin.post(`/bank-transactions/${c.id}/collection`, { fileId: file })).status).toBe(200);
    expect(await statuses(ids)).toEqual(['open', 'paid', 'paid']);
    expect(await ctx.db.selectFrom('allocation').select('id').where('status', '=', 'reversed').where('amount_cents', '=', 1000).execute()).toHaveLength(1);
  });

  it('does not match an amount that fits neither the file nor its remaining items', async () => {
    const { ids, date, first } = await einzug();
    await csv([ret(date, 1000, first.endToEndId)]);
    const r = await csv([credit(date, date, 5500)]);
    expect(r.body).toMatchObject({ imported: 1, autoMatched: 0 });
    expect(await statuses(ids)).toEqual(['open', 'open', 'open']);
  });
});

describe('Sammelgutschrift von Hand einer Einzugsdatei zuordnen', () => {
  it('offers the file with its fit, settles it, audits it and can be undone', async () => {
    const { ids, date, fileId: file, sum, run } = await einzug();
    await csv([credit(before(date, 3), before(date, 3), sum)]);
    const [tx] = await openTx();
    // The ordinary manual allocation stays refused: the invoices are in a running debit.
    expect((await admin.post(`/bank-transactions/${tx!.id}/allocate`, { allocations: [{ invoiceId: ids[0], amountCents: 1000 }, { invoiceId: ids[1], amountCents: 2000 }, { invoiceId: ids[2], amountCents: 3000 }] })).body.type).toContain('in-collection');

    const cand = await admin.get(`/bank-transactions/${tx!.id}/collection-files`);
    expect(cand.body).toEqual([expect.objectContaining({ fileId: file, itemCount: 3, openCount: 3, returnedCount: 0, controlSumCents: 6000, fits: true })]);

    const done = await admin.post(`/bank-transactions/${tx!.id}/collection`, { fileId: file });
    expect(done.status, JSON.stringify(done.body)).toBe(200);
    expect(await statuses(ids)).toEqual(['paid', 'paid', 'paid']);
    expect((await admin.get(`/collection-runs/${run.id}`)).body.status).toBe('settled');
    const ev = await ctx.db.selectFrom('audit_event').select('diff').where('action', '=', 'bank_transaction.collection_assigned').execute();
    expect(ev).toHaveLength(1);
    // Done once: a second try is refused.
    expect((await admin.post(`/bank-transactions/${tx!.id}/collection`, { fileId: file })).body.type).toContain('not-credit');

    expect((await admin.post(`/bank-transactions/${tx!.id}/unmatch`, {})).status).toBe(200);
    expect(await statuses(ids)).toEqual(['open', 'open', 'open']);
  });

  it('settles the remaining items of a file with a return', async () => {
    const { ids, date, fileId: file, first } = await einzug();
    await csv([credit(before(date, 3), before(date, 3), 6000), ret(addBusinessDays(date, 2), 1000, first.endToEndId)]);
    const [tx] = await openTx();
    expect(tx!.amountCents).toBe(6000);
    expect((await admin.get(`/bank-transactions/${tx!.id}/collection-files`)).body).toEqual([expect.objectContaining({ openCount: 2, returnedCount: 1, fits: true })]);
    expect((await admin.post(`/bank-transactions/${tx!.id}/collection`, { fileId: file })).status).toBe(200);
    expect(await statuses(ids)).toEqual(['open', 'paid', 'paid']);
    // The 10 euros the credit carried for the returned item show up as the gap between amount and allocations.
    const done = ((await admin.get('/bank-transactions?status=matched')).body as { id: string; amountCents: number; returnedCents: number; allocations: { amountCents: number }[] }[]).find((t) => t.id === tx!.id)!;
    expect(done.amountCents - done.allocations.reduce((n, a) => n + a.amountCents, 0)).toBe(1000);
    expect(done.returnedCents).toBe(1000);
  });

  it('reports no returned amount on a credit for one item, also when another item of its file came back', async () => {
    const { run, date, first } = await einzug();
    const second = run.items.find((i: { amountCents: number }) => i.amountCents === 2000) as { endToEndId: string };
    await csv([e2eCredit(date, 2000, second.endToEndId), ret(addBusinessDays(date, 2), 1000, first.endToEndId)]);
    const single = ((await admin.get('/bank-transactions?status=matched')).body as { amountCents: number; returnedCents: number }[]).find((t) => t.amountCents === 2000)!;
    expect(single.returnedCents).toBe(0);
  });

  it('refuses an amount that does not fit and books nothing', async () => {
    const { ids, date, fileId: file } = await einzug();
    await csv([credit(date, date, 5500)]);
    const [tx] = await openTx();
    expect((await admin.get(`/bank-transactions/${tx!.id}/collection-files`)).body[0].fits).toBe(false);
    const res = await admin.post(`/bank-transactions/${tx!.id}/collection`, { fileId: file });
    expect(res.status).toBe(409);
    expect(res.body.type).toContain('amount-mismatch');
    expect(await statuses(ids)).toEqual(['open', 'open', 'open']);
  });

  it.each([['only settled items', false], ['an open and a settled item', true]])('offers the fitting file although 31 closer ones of the same sum have %s', async (_n, open) => {
    const { date, fileId: file, sum } = await einzug();
    // 31 files of the same account and sum, collected closer to the credit; none of them can take a credit any more.
    await sql`
      with src as (select r.* from collection_run r join collection_file f on f.run_id = r.id where f.id = ${file}::uuid),
      runs as (
        insert into collection_run (organization_id, bank_account_id, kind, status, collection_date)
        select organization_id, bank_account_id, kind, 'submitted', collection_date - n from src, generate_series(1, 31) n
        returning id
      ), files as (
        insert into collection_file (organization_id, run_id, position, message_id, schema, xml_encrypted, sha256, item_count, control_sum_cents)
        select f.organization_id, runs.id, 1, 'ALT-' || runs.id, f.schema, f.xml_encrypted, f.sha256 || runs.id, f.item_count, f.control_sum_cents from runs, collection_file f where f.id = ${file}::uuid
        returning id, run_id
      ), src_items as (select i.*, row_number() over (order by i.amount_cents) as n from collection_item i where i.file_id = ${file}::uuid)
      insert into collection_item
      select (jsonb_populate_record(null::collection_item, to_jsonb(i) - 'n' || jsonb_build_object('id', gen_random_uuid(), 'run_id', f.run_id, 'file_id', f.id,
        'end_to_end_id', left(md5(f.id::text || i.id::text), 32), 'status', case when ${open} and i.n > 1 then 'included' else 'settled' end))).*
      from files f, src_items i`.execute(ctx.db);
    await csv([credit(before(date, 30), before(date, 30), sum)]);
    const [tx] = await openTx();
    const cand = (await admin.get(`/bank-transactions/${tx!.id}/collection-files`)).body as { fileId: string; fits: boolean }[];
    expect(cand).toEqual([expect.objectContaining({ fileId: file, fits: true })]);
  });

  it('refuses the file when a returned item was already paid by a credit of its own, so the return is booked once', async () => {
    const { ids, date, fileId: file, first } = await einzug();
    await csv([e2eCredit(date, 1000, first.endToEndId)]);
    await csv([ret(addBusinessDays(date, 1), 1000, first.endToEndId)]);
    const r = await csv([credit(addBusinessDays(date, 2), addBusinessDays(date, 2), 6000)]);
    expect(r.body).toMatchObject({ imported: 1, autoMatched: 0 });
    const [tx] = await openTx();
    expect((await admin.get(`/bank-transactions/${tx!.id}/collection-files`)).body[0].fits).toBe(false);
    expect((await admin.post(`/bank-transactions/${tx!.id}/collection`, { fileId: file })).status).toBe(409);
    expect(await statuses(ids)).toEqual(['open', 'open', 'open']);
    expect(await balances()).toEqual({ bank: 0, journal: 0 });
  });

  it('takes the right credit after a wrong one was undone, and the ledger equals the bank', async () => {
    const { ids, date, fileId: file, first } = await einzug();
    await csv([credit(before(date, 30), before(date, 30), 6000), credit(before(date, 29), before(date, 29), 6000), ret(addBusinessDays(date, 2), 1000, first.endToEndId)]);
    const [wrong, right] = (await openTx()).filter((t) => t.amountCents > 0);
    expect((await admin.post(`/bank-transactions/${wrong!.id}/collection`, { fileId: file })).status).toBe(200);
    expect(await balances()).toEqual({ bank: 5000, journal: 5000 });
    expect((await admin.post(`/bank-transactions/${wrong!.id}/unmatch`, {})).status).toBe(200);
    // The wrong one is matched elsewhere first: it still does not block the file.
    const other = await debitor('Andere', IBANS[0]!, 6000);
    expect((await admin.post(`/bank-transactions/${wrong!.id}/allocate`, { allocations: [{ invoiceId: other, amountCents: 6000 }] })).status).toBe(200);
    expect((await admin.post(`/bank-transactions/${right!.id}/collection`, { fileId: file })).status).toBe(200);
    expect(await statuses(ids)).toEqual(['open', 'paid', 'paid']);
    expect(await balances()).toEqual({ bank: 11000, journal: 11000 });
    const ev = await ctx.db.selectFrom('audit_event').select('entity_id').where('action', '=', 'invoice.returned_payment_booked').execute();
    expect(ev.map((e) => e.entity_id)).toEqual([ids[0], ids[0]]);
  });

  it('says so when every item of the file came back', async () => {
    const { date, fileId: file, run } = await einzug();
    await csv(run.items.map((i: { amountCents: number; endToEndId: string }) => ret(date, i.amountCents, i.endToEndId)));
    await csv([credit(date, date, 6000)]);
    const tx = (await openTx()).find((t) => t.amountCents > 0)!;
    expect((await admin.post(`/bank-transactions/${tx.id}/collection`, { fileId: file })).body.type).toContain('nothing-open');
  });

  it('is closed to those who may not write bank data', async () => {
    const { date, fileId: file, sum } = await einzug();
    await csv([credit(date, date, sum + 1)]);
    const [tx] = await openTx();
    const trainer = client(ctx.app, { cookie: await userWithRole(ctx.app, adminCookie, 'Trainer:in') });
    expect((await trainer.get(`/bank-transactions/${tx!.id}/collection-files`)).status).toBe(403);
    expect((await trainer.post(`/bank-transactions/${tx!.id}/collection`, { fileId: file })).status).toBe(403);
  });

  it('refuses a file that was never downloaded or submitted', async () => {
    const ids: string[] = [];
    for (let i = 0; i < 2; i++) ids.push(await debitor(`Zahler${i}`, IBANS[i]!, 1000 * (i + 1)));
    const date = addBusinessDays(today(), 3);
    const run = (await admin.post('/collection-runs', { bankAccountId: accountId, collectionDate: date, invoiceIds: ids })).body;
    await csv([credit(date, date, 3000)]);
    const [tx] = await openTx();
    expect((await admin.get(`/bank-transactions/${tx!.id}/collection-files`)).body).toEqual([]);
    const res = await admin.post(`/bank-transactions/${tx!.id}/collection`, { fileId: await fileId(run.id) });
    expect(res.status).toBe(409);
    expect(res.body.type).toContain('not-sent');
    expect(await statuses(ids)).toEqual(['open', 'open']);
  });

  it('undoing a settlement with a return keeps the returned item returned', async () => {
    const { ids, date, fileId: file, first } = await einzug();
    await csv([credit(before(date, 3), before(date, 3), 6000), ret(addBusinessDays(date, 2), 1000, first.endToEndId)]);
    const credits = (await openTx()).filter((t) => t.amountCents > 0);
    expect((await admin.post(`/bank-transactions/${credits[0]!.id}/collection`, { fileId: file })).status).toBe(200);
    expect((await admin.post(`/bank-transactions/${credits[0]!.id}/unmatch`, {})).status).toBe(200);
    expect(await statuses(ids)).toEqual(['open', 'open', 'open']);
    const items = (await ctx.db.selectFrom('collection_item').select(['amount_cents', 'status']).orderBy('amount_cents').execute()).map((i) => `${i.amount_cents}:${i.status}`);
    expect(items).toEqual(['1000:returned', '2000:included', '3000:included']);
  });
});
