import { readFileSync } from 'node:fs';
import { afterAll, afterEach, beforeEach, expect, it, vi } from 'vitest';
import { client, reset, setupClub, testApp, userWithRole } from './helpers.ts';
import { setMailer } from '../src/server/mail/transport.ts';
import { processQueue } from '../src/server/mail/worker.ts';
import { addBusinessDays } from '../src/server/sepa/pain.ts';
import { addDays, formatDate } from '../src/shared/dates.ts';
import { defaultDocuments, type FeeDocuments } from '../src/shared/fees.ts';

const ctx = await testApp();
afterAll(() => ctx.close());
afterEach(() => setMailer(null));
let admin: ReturnType<typeof client>;
let cookie: string;
let plan: string;
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(new Date());
const address = { street: 'Platz 1', postalCode: '12345', city: 'Musterstadt' };
const iban = 'DE89370400440532013000';
const documents = { transfer: 'notice', none: 'invoice', cash: 'none', direct_debit: 'sepa' } as const;

beforeEach(async () => {
  await reset(ctx.db);
  cookie = (await setupClub(ctx.app)).cookie;
  admin = client(ctx.app, { cookie });
  const result = await admin.patch('/organization', { ...address, iban, creditorId: 'DE98ZZZ09999999999', feeDocuments: documents });
  expect(result.body.feeDocuments, JSON.stringify(result.body)).toEqual(documents);
  plan = (await admin.post('/fee-plans', { name: 'Beitrag', version: { validFrom: '2020-01-01', amountCents: 12000, intervalMonths: 12 } })).body.id;
});

async function member(method: keyof FeeDocuments, mandate = true) {
  const m = (await admin.post('/members', { ...address, firstName: 'Eva', lastName: method, email: method + '@example.org', joinDate: '2024-01-01' })).body;
  await admin.patch(`/members/${m.id}/payment-method`, { paymentMethod: method });
  if (method === 'direct_debit' && mandate) {
    expect((await admin.post(`/members/${m.id}/mandates`, { signedOn: today, accountHolder: 'Anderer Name', iban: 'DE02120300000000202051' })).status).toBe(201);
  }
  expect((await admin.post(`/members/${m.id}/fee-assignments`, { feePlanId: plan, validFrom: '2024-01-01' })).status).toBe(201);
  return m;
}
const preview = async () => (await admin.post('/fee-runs', { until: '2024-12-31', issueDate: '2024-01-01' })).body;
const positions = () => ctx.db.selectFrom('invoice').selectAll().execute();

it('mixes four choices, freezes PDFs, skips internal claims and keeps the invoice sequence', async () => {
  for (const method of Object.keys(documents)) await member(method as keyof FeeDocuments);
  const r = await preview();
  expect(r.documents).toEqual(documents);
  const posted = await admin.post(`/fee-runs/${r.id}/post`, {});
  expect(posted.body.invoiceCount, JSON.stringify(posted.body)).toBe(1);
  expect((await admin.post(`/fee-runs/${r.id}/post`, {})).status).toBe(409);
  expect((await preview()).totals.lines).toBe(0);
  const rows = await positions();
  expect(rows.map(x => x.document_type).sort()).toEqual(['invoice', 'none', 'notice', 'sepa']);
  expect(rows.find(x => x.document_type === 'invoice')!.number).toBe('R-2024-00001');
  await admin.patch('/organization', { street: 'Neue Straße 1' });
  for (const row of rows.filter(x => x.document_type !== 'invoice')) {
    expect(row.number).toMatch(/^B-/);
    const pdf = await ctx.app.inject({ url: `/api/v1/invoices/${row.id}/pdf`, headers: { cookie } });
    if (row.document_type === 'none') expect(pdf.statusCode).toBe(404);
    else expect(pdf.rawPayload.equals(row.pdf!)).toBe(true);
  }
  const sendMail = vi.fn(async () => ({ messageId: 'test' }));
  setMailer({ sendMail } as never);
  const send = () => admin.post('/invoices/send-mail', { feeRunId: r.id });
  expect((await send()).body.sent).toBe(3);
  expect((await send()).body.sent).toBe(0);
  expect((await admin.get('/collection-runs/candidates')).body.find((c: {plannedDate:string}) => c.plannedDate).readiness).toBe('no_prenotification');
  await processQueue(ctx.db);
  expect(sendMail).toHaveBeenCalledTimes(3);
  const notice = rows.find(row => row.document_type === 'notice')!;
  expect((await admin.post('/invoices/send-mail', { invoiceIds: [notice.id], resend: true })).body.sent).toBe(1);
  await processQueue(ctx.db);
  expect(sendMail).toHaveBeenCalledTimes(4);
  expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ subject: 'Beitragsmitteilung ' + notice.number }));
  expect((await admin.get('/collection-runs/candidates')).body.find((c: {plannedDate:string}) => c.plannedDate).readiness).toBe('ok');
});

it('keeps overrides local and supports partial payment and dunning without a PDF', async () => {
  await member('transfer');
  const r = await preview();
  const post = await admin.post(`/fee-runs/${r.id}/post`, { documents: { ...defaultDocuments, transfer: 'none' } });
  expect(post.body.invoiceCount).toBe(0);
  expect((await preview()).documents).toEqual(documents);
  const inv = (await positions())[0]!;
  expect(inv.pdf).toBeNull();
  const payment = await admin.post(`/invoices/${inv.id}/payments`, { amountCents: 2000, bookedOn: '2024-06-02', method: 'cash' });
  expect(payment.body.status).toBe('partially_paid');
  const journal = () => admin.get('/ledger/entries?from=2024-01-01&to=2024-12-31');
  const entries = (await journal()).body;
  expect(entries).toHaveLength(1);
  expect(entries[0].lines).toContainEqual(expect.objectContaining({ debitCents: 2000 }));
  expect((await journal()).body).toHaveLength(1);
  expect((await admin.post(`/invoices/${inv.id}/dunning`, { level: 1 })).status).toBe(200);
  expect((await admin.post(`/fee-runs/${r.id}/cancel`, {})).status).toBe(409);
});

it('rolls back invalid mandates and rejects invalid settings', async () => {
  await member('transfer');
  await member('direct_debit', false);
  expect((await admin.patch('/organization', { feeDocuments: { ...documents, cash: 'sepa' } })).status).toBe(400);
  const r = await preview();
  expect((await admin.post(`/fee-runs/${r.id}/post`, {})).status).toBe(409);
  expect(await positions()).toHaveLength(0);
  expect((await ctx.db.selectFrom('assessment').selectAll().execute())).toHaveLength(0);
});

it('requires timely actual dispatch and exact amount and date before XML export', async () => {
  await member('direct_debit');
  const r = await preview();
  expect((await admin.post(`/fee-runs/${r.id}/post`, {})).status).toBe(200);
  const inv = (await positions())[0]!;
  const candidate = async () => (await admin.get('/collection-runs/candidates')).body[0];
  const c = await candidate();
  expect(c.readiness).toBe('no_prenotification');
  const body = { invoiceId: inv.id, sentOn: today, collectionDate: r.debitDate, mandateReference: c.mandateReference, amountCents: c.openCents };
  const path = '/collection-runs/confirm-notice';
  const reader = client(ctx.app, { cookie: await userWithRole(ctx.app, cookie, 'Steuerberatung', null) });
  expect((await reader.post(path, body)).status).toBe(403);
  expect((await admin.post(path, { ...body, collectionDate: addDays(today, 1) })).status).toBe(400);
  expect((await admin.post(path, body)).status).toBe(200);
  expect((await candidate()).readiness).toBe('ok');
  const account = await admin.post('/bank-accounts', { name: 'Konto', iban, bic: 'COBADEFFXXX', openingDate: '2024-01-01', openingBalanceCents: 0 });
  const collect = (collectionDate: string) => admin.post('/collection-runs', { bankAccountId: account.body.id, collectionDate, invoiceIds: [inv.id] });
  expect((await collect(addBusinessDays(r.debitDate, 1))).status).toBe(409);
  await admin.post(`/invoices/${inv.id}/payments`, { amountCents: 1000, bookedOn: today, method: 'cash' });
  expect((await candidate()).readiness).toBe('no_prenotification');
  expect((await admin.post(path, { ...body, amountCents: 11000 })).status).toBe(200);
  const run = await collect(r.debitDate);
  expect(run.status, JSON.stringify(run.body)).toBe(201);
  const xml = await ctx.app.inject({ url: `/api/v1/collection-runs/${run.body.id}/files/1`, headers: { cookie } });
  expect(xml.body).toContain('Anderer Name');
  expect(xml.body).toContain('110.00');
  expect((await collect(r.debitDate)).status).toBe(409);
});

it('uses the household payer and combines fees with the discount, then reverses internally', async () => {
  const payer = await member('direct_debit');
  const other = await member('cash');
  const hh = await admin.post('/households', { name: 'Familie', payerPersonId: payer.personId, memberIds: [payer.id, other.id] });
  await admin.post(`/households/${hh.body.id}/rules`, { validFrom: '2024-01-01', kind: 'percent', fromNth: 2, percentBp: 5000 });
  const r = await preview();
  expect(r.households[0].paymentMethod).toBe('direct_debit');
  const discounts = await admin.post(`/fee-runs/${r.id}/discounts`, { excludeLineKeys: [r.members[0].lines[0].key] });
  expect(discounts.body[hh.body.id]).toBe(0);
  expect((await admin.post(`/fee-runs/${r.id}/post`, {})).body.documentCounts.sepa).toBe(1);
  const rows = await positions();
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ total_cents: 18000, recipient_person_id: payer.personId, recipient: { accountHolder: 'Anderer Name' } });
  expect((await admin.post(`/fee-runs/${r.id}/cancel`, {})).status).toBe(200);
  expect((await positions()).find(i => i.kind === 'cancellation')).toMatchObject({ document_type: 'none', pdf: null });
  expect((await preview()).totals.lines).toBe(2);
});

it('settles and reopens an undocumented claim after a bank return, requiring fresh notice', async () => {
  await member('direct_debit');
  const r = await preview();
  await admin.post(`/fee-runs/${r.id}/post`, { documents: { ...documents, direct_debit: 'none' } });
  const c = (await admin.get('/collection-runs/candidates')).body[0];
  const body = { invoiceId: c.invoiceId, sentOn: today, collectionDate: r.debitDate, mandateReference: c.mandateReference, amountCents: c.openCents };
  expect((await admin.post('/collection-runs/confirm-notice', body)).status).toBe(200);
  const account = await admin.post('/bank-accounts', { name: 'Konto', iban, bic: 'COBADEFFXXX', openingDate: '2024-01-01', openingBalanceCents: 100000 });
  const run = await admin.post('/collection-runs', { bankAccountId: account.body.id, collectionDate: r.debitDate, invoiceIds: [c.invoiceId] });
  const content = readFileSync(new URL('./fixtures/camt053-v08.xml', import.meta.url), 'utf8')
    .replaceAll('OV-1-0002', run.body.items[0].endToEndId).replaceAll('2026-11-02', r.debitDate).replaceAll('2026-11-03', r.debitDate);
  const result = await admin.post(`/bank-accounts/${account.body.id}/imports`, { format: 'camt053', content });
  expect(result.body).toMatchObject({ returns: 1 });
  expect((await admin.get(`/invoices/${c.invoiceId}`)).body.status).toBe('open');
  expect((await admin.get('/collection-runs/candidates')).body[0].readiness).toBe('no_prenotification');
});

it('archives a single notice, handles postal delivery and leaves free periods unbilled', async () => {
  const m = await member('transfer');
  await ctx.db.updateTable('person').set({ email: null }).where('id', '=', m.personId).execute();
  plan = (await admin.post('/fee-plans', { name: 'Frei', version: { validFrom: '2020-01-01', amountCents: 0, intervalMonths: 12 } })).body.id;
  await member('cash');
  const r = await preview();
  expect((await admin.post(`/fee-runs/${r.id}/post`, {})).body.documentCounts).toEqual({ notice: 1, sepa: 0, invoice: 0, none: 0 });
  const mail = await admin.post('/invoices/send-mail', { feeRunId: r.id });
  expect(mail.body.sent).toBe(0);
  expect(mail.body.toPrint).toHaveLength(1);
});

it('rejects incomplete addresses and protects non-ideal revenue', async () => {
  const payer = await member('transfer');
  const r = await preview();
  await ctx.db.updateTable('person').set({ street: null }).where('id', '=', payer.personId).execute();
  expect((await admin.post(`/fee-runs/${r.id}/post`, {})).body.type).toContain('address-required');
  await ctx.db.updateTable('fee_plan').set({ sphere: 'zweck' }).where('id', '=', plan).execute();
  const next = await preview();
  expect((await admin.post(`/fee-runs/${next.id}/post`, { documents: { ...documents, transfer: 'none' } })).body.type).toContain('invoice-required');
  expect(await positions()).toHaveLength(0);
});

it('freezes separate formatted templates per document and renders the actual periods and debit date', async () => {
  await member('direct_debit');
  await member('transfer');
  await member('none');
  const r = (await admin.post('/fee-runs', { until: '2025-12-31', issueDate: '2025-01-01' })).body;
  expect((await admin.post(`/fee-runs/${r.id}/post`, {})).status).toBe(200);
  const claims = await positions();
  const debit = claims.find(i => i.document_type === 'sepa')!;
  const notice = claims.find(i => i.document_type === 'notice')!;
  const snapshot = debit.recipient as { mandateReference: string };
  const path = '/mail-templates/fee_sepa';
  const sepa = {
    name: 'Einzug', subject: 'Einzug {{beitragsreferenz}} am {{einzugsdatum}}',
    body: 'Einzug', bodyHtml: '<p>Hallo {{vorname}}</p><p><strong>{{beitragszeitraum}}</strong> {{betrag}} {{mandatsreferenz}} {{glaeubiger_id}}</p>',
  };
  const reader = client(ctx.app, { cookie: await userWithRole(ctx.app, cookie, 'Steuerberatung', null) });
  expect((await reader.put(path, sepa)).status).toBe(403);
  expect((await admin.put(path, sepa)).status).toBe(200);
  expect((await admin.put('/mail-templates/fee_notice', {
    name: 'Beitrag', subject: 'Beitrag {{beitragsreferenz}}', body: 'Fällig am {{faellig}}', bodyHtml: '<p>Fällig am <em>{{faellig}}</em></p>',
  })).status).toBe(200);
  const previewMail = (await admin.post('/messages/preview', sepa)).body;
  expect(previewMail.subject).toContain('16.03.2027');
  expect(previewMail.html).toContain('DE98ZZZ09999999999');
  expect((await admin.post('/invoices/send-mail', { feeRunId: r.id })).body.sent).toBe(3);
  expect((await admin.del(path)).status).toBe(204);
  const mails: { subject: string; text: string; html: string; attachments: { filename: string }[] }[] = [];
  setMailer({ sendMail: async (mail: typeof mails[number]) => { mails.push(mail); return { messageId: 'test' }; } } as never);
  await processQueue(ctx.db);
  const announcement = mails.find(m => m.subject === `Einzug ${debit.number} am ${formatDate(r.debitDate)}`)!;
  expect(announcement.html).toContain('<strong>01.01.2024–31.12.2024, 01.01.2025–31.12.2025</strong>');
  expect(announcement.text).toContain(snapshot.mandateReference);
  expect(announcement.text).toContain('DE98ZZZ09999999999');
  expect(announcement.text).toContain('240,00');
  expect(announcement.attachments[0]!.filename).toBe(debit.number + '.pdf');
  const contribution = mails.find(m => m.subject === 'Beitrag ' + notice.number)!;
  expect(contribution.html).toContain('<em>' + formatDate(notice.due_date) + '</em>');
  expect(contribution.text).not.toContain(snapshot.mandateReference);
  expect(mails.some(m => m.subject.startsWith('Deine Rechnung R-'))).toBe(true);
  expect((await admin.post('/invoices/send-mail', { invoiceIds: [debit.id], resend: true })).body.sent).toBe(1);
  await processQueue(ctx.db);
  expect(mails[3]!.subject).toContain('SEPA-Lastschriftankündigung');
  expect(mails[3]!.text).toContain(formatDate(r.debitDate));
  for (const mail of mails) expect(mail.subject + mail.html + mail.text).not.toContain('{{');
});

it('matches B references from unrelated accounts and suggests partial payments', async () => {
  await member('transfer');
  await member('cash');
  const r = await preview();
  await admin.post(`/fee-runs/${r.id}/post`, {});
  const claims = await positions();
  const full = claims.find(i => i.document_type === 'notice')!;
  const partial = claims.find(i => i.document_type === 'none')!;
  const account = await admin.post('/bank-accounts', { name: 'Konto', iban, bic: 'COBADEFFXXX', openingDate: '2024-01-01', openingBalanceCents: 0 });
  const content = `Buchungstag;Verwendungszweck;Beguenstigter/Zahlungspflichtiger;Kontonummer/IBAN;Betrag
03.11.2024;Beitrag ${full.number!.toLowerCase()};Andere Person;DE02120300000000202051;120,00
04.11.2024;Teilbetrag ${partial.number};Andere Person;DE02120300000000202051;20,00`;
  expect((await admin.post(`/bank-accounts/${account.body.id}/imports`, { format: 'csv', content })).body.autoMatched).toBe(1);
  expect((await admin.get('/bank-transactions')).body).toContainEqual(expect.objectContaining({
    amountCents: 2000, suggestions: [expect.objectContaining({ invoiceId: partial.id })],
  }));
});

it('buffers dispatch and reports expired SEPA notices separately in mixed mailings', async () => {
  await member('direct_debit');
  await member('transfer');
  const r = await preview();
  expect(r.debitDate >= addDays(today, 17)).toBe(true);
  expect((await admin.post(`/fee-runs/${r.id}/post`, {})).status).toBe(200);
  const debit = (await positions()).find(i => i.document_type === 'sepa')!;
  await admin.patch('/organization', { prenotificationDays: 60 });
  expect((await admin.post('/invoices/send-mail', { feeRunId: r.id })).body).toMatchObject({
    sent: 1, expired: [{ number: debit.number }],
  });
  expect(await ctx.db.selectFrom('delivery').select('id').where('invoice_id', '=', debit.id).execute()).toHaveLength(0);
});

it('reports all affected payers and rolls back the run', async () => {
  await member('direct_debit', false);
  await member('transfer');
  await admin.patch('/organization', { street: null });
  const r = await preview();
  const result = await admin.post(`/fee-runs/${r.id}/post`, {});
  expect(result.status).toBe(409);
  expect(result.body.detail).toContain('transfer');
  expect(result.body.detail).toContain('direct_debit');
  expect(await positions()).toHaveLength(0);
});

it('confirms multiple notices atomically with individual amounts and mandates', async () => {
  await member('direct_debit');
  const r = await preview();
  await admin.post(`/fee-runs/${r.id}/post`, {});
  const next = (await admin.post('/fee-runs', { until: '2025-12-31', issueDate: '2025-01-01' })).body;
  await admin.post(`/fee-runs/${next.id}/post`, {});
  const candidates: { invoiceId: string; mandateReference: string; openCents: number }[] = (await admin.get('/collection-runs/candidates')).body;
  // Make the second item fail after the first has been written.
  const items = candidates.sort((a, b) => a.invoiceId.localeCompare(b.invoiceId)).map(c =>
    ({ invoiceId: c.invoiceId, amountCents: c.openCents, mandateReference: c.mandateReference }));
  expect(items).toHaveLength(2);
  const path = '/collection-runs/confirm-notice';
  const dates = { sentOn: today, collectionDate: r.debitDate };
  expect((await admin.post(path, { ...dates, items: [items[0], items[0]] })).status).toBe(400);
  expect((await admin.post(path, { ...dates, items: [items[0], { ...items[1]!, amountCents: 1 }] })).status).toBe(409);
  expect(await ctx.db.selectFrom('sepa_prenotification').select('id').execute()).toHaveLength(0);
  expect((await admin.post(path, { ...dates, items })).status).toBe(200);
  expect(await ctx.db.selectFrom('sepa_prenotification').select('id').execute()).toHaveLength(2);
});

it('uses club and individual dunning texts without an invoice', async () => {
  await member('cash');
  const r = await preview();
  await admin.post(`/fee-runs/${r.id}/post`, {});
  const inv = (await positions())[0]!;
  await admin.post(`/invoices/${inv.id}/dunning`, { level: 1 });
  expect((await admin.put('/mail-templates/dunning', { name: 'Mahnung', subject: 'Verein', body: 'Bitte zahlen', bodyHtml: '<p>Bitte <strong>zahlen</strong></p>' })).status).toBe(200);
  const sendMail = vi.fn(async () => ({ messageId: 'test' }));
  setMailer({ sendMail } as never);
  const data = { invoiceIds: [inv.id], template: 'dunning' };
  await admin.post('/invoices/send-mail', data);
  await processQueue(ctx.db);
  expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ subject: 'Verein', html: expect.stringContaining('<strong>zahlen</strong>') }));
  await admin.post('/invoices/send-mail', { ...data, resend: true, subject: 'Individuell', body: 'Eigener Text' });
  await processQueue(ctx.db);
  expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ subject: 'Individuell', text: expect.stringContaining('Eigener Text') }));
});
