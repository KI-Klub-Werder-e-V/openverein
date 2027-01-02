import { PDFDocument } from 'pdf-lib';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { processQueue } from '../src/server/mail/worker.ts';
import { setMailer } from '../src/server/mail/transport.ts';
import { maxDate, todayIn } from '../src/shared/dates.ts';
import { client, reset, setupClub, testApp } from './helpers.ts';

const MAILPIT = process.env.MAILPIT_URL ?? 'http://localhost:18025';

const ctx = await testApp();
afterAll(() => ctx.close());

let admin: ReturnType<typeof client>;
let cookie: string;
let acc: (n: string) => string;
const today = () => todayIn('Europe/Berlin');
const currentYear = () => Number(today().slice(0, 4));
// A notice from last year keeps the tests valid in later years.
const settings = { kind: 'freistellung', office: 'Musterstadt', taxNumber: '12/345/67890', date: `${currentYear() - 1}-05-01`, period: '2021–2023', purposes: 'des Sports (§ 52 Abs. 2 Satz 1 Nr. 21 AO)', signer: 'Erika Mustermann, Kassenwartin', machineNotifiedOn: null };
const donor = { lastName: 'Krause', firstName: 'Bernd', street: 'Bäckerweg 3', postalCode: '12345', city: 'Musterstadt' };

beforeEach(async () => {
  await reset(ctx.db);
  cookie = (await setupClub(ctx.app)).cookie;
  admin = client(ctx.app, { cookie });
  await admin.patch('/organization', { street: 'Platz 1', postalCode: '12345', city: 'Musterstadt' });
  const accounts = (await admin.get('/ledger/accounts')).body as { id: string; number: string }[];
  acc = (n) => accounts.find((a) => a.number === n)!.id;
});

describe('donations', () => {
  it('records a donation with its booking, refuses receipts without exemption data, issues and cancels one', async () => {
    const d = await admin.post('/donations', { donor, date: '2026-03-05', amountCents: 25000, moneyAccountId: acc('1100'), incomeAccountId: acc('4100') });
    expect(d.status, JSON.stringify(d.body)).toBe(201);
    expect(d.body.journalNumber).toBe(1);
    const issue = () => admin.post('/donation-receipts', { personId: d.body.personId, donationIds: [d.body.id] });
    expect((await issue()).body.type).toContain('exemption-missing');
    await admin.put('/donations/settings', settings);
    const r = await issue();
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    expect(r.body).toMatchObject({ kind: 'single', totalCents: 25000, number: expect.stringMatching(/^ZB-\d{4}-0001$/) });
    const pdf = await ctx.app.inject({ url: `/api/v1/donation-receipts/${r.body.id}/pdf`, headers: { cookie } });
    expect(pdf.rawPayload.subarray(0, 4).toString()).toBe('%PDF');
    // No second receipt for the same donation, no deleting it, no editing the receipt.
    expect((await issue()).status).toBe(409);
    expect((await admin.post(`/donations/${d.body.id}/void`, { reason: 'falsch erfasst' })).status).toBe(409);
    await expect(ctx.db.updateTable('donation_receipt').set({ total_cents: 1 }).execute()).rejects.toThrow(/immutable/);
    // Cancel, then the donation can be confirmed again.
    expect((await admin.post(`/donation-receipts/${r.body.id}/cancel`, { reason: 'Name falsch geschrieben' })).body.status).toBe('cancelled');
    expect((await issue()).status).toBe(201);
  });

  it('voids a wrong donation after its receipt was cancelled, reverses its booking, and finds past donors', async () => {
    await admin.put('/donations/settings', settings);
    const d = await admin.post('/donations', { donor, date: '2026-03-05', amountCents: 100000, moneyAccountId: acc('1100'), incomeAccountId: acc('4100') });
    const r = await admin.post('/donation-receipts', { personId: d.body.personId, donationIds: [d.body.id] });
    await admin.post(`/donation-receipts/${r.body.id}/cancel`, { reason: 'Betrag falsch erfasst' });
    expect((await admin.post(`/donations/${d.body.id}/void`, { reason: 'Betrag falsch erfasst' })).status).toBe(204);
    expect((await admin.get('/donations?year=2026')).body).toHaveLength(0);
    expect((await admin.post('/donation-receipts/annual', { year: 2026 })).body.issued).toBe(0);
    const journal = (await admin.get(`/ledger/entries?from=2026-01-01&to=${maxDate('2026-12-31', today())}`)).body as { source: string; reversedBy: number | null }[];
    expect(journal.find((e) => e.source === 'donation')!.reversedBy).not.toBeNull();
    expect((await admin.get('/donations/donors?q=krau')).body).toEqual([expect.objectContaining({ personId: d.body.personId, name: 'Bernd Krause' })]);
    // Donation postings are corrected at the donation.
    const entry = (await admin.get(`/ledger/entries?from=2026-01-01&to=${maxDate('2026-12-31', today())}`)).body.find((e: { source: string }) => e.source === 'donation');
    expect((await admin.post(`/ledger/entries/${entry.id}/reverse`, {})).status).toBe(409);
  });

  it('runs the annual receipts as collective receipts per donor and skips donors without address', async () => {
    const year = currentYear() - 1;
    await admin.put('/donations/settings', settings);
    const a = await admin.post('/donations', { donor, date: `${year}-01-10`, amountCents: 5000 });
    await admin.post('/donations', { personId: a.body.personId, date: `${year}-06-10`, amountCents: 7000, waiver: true });
    const m = (await admin.post('/members', { lastName: 'Ohneadresse', joinDate: `${year - 2}-01-01` })).body;
    await admin.post('/donations', { personId: m.personId, date: `${year}-02-01`, amountCents: 1000 });
    const run = await admin.post('/donation-receipts/annual', { year });
    expect(run.body.issued).toBe(1);
    expect(run.body.skipped).toEqual([{ donorName: 'Ohneadresse', reason: expect.stringContaining('Anschrift') }]);
    const receipts = (await admin.get(`/donation-receipts?year=${year}`)).body;
    expect(receipts[0]).toMatchObject({ kind: 'collective', totalCents: 12000, donationCount: 2 });
  });

  it('refuses receipts on an exemption notice older than five years', async () => {
    await admin.put('/donations/settings', { ...settings, date: '2019-01-01' });
    const d = await admin.post('/donations', { donor, date: '2026-03-05', amountCents: 1000 });
    expect((await admin.post('/donation-receipts', { personId: d.body.personId, donationIds: [d.body.id] })).body.type).toContain('exemption-expired');
  });

  it('records in-kind donations without booking, confirms each on its own template, and keeps them out of collective receipts', async () => {
    await admin.put('/donations/settings', settings);
    const inKind = { description: 'Zehn Fußbälle Größe 5, neu, Kaufpreis laut Rechnung 250 €', source: 'private', valuationDocs: true };
    expect((await admin.post('/donations', { donor, date: '2026-03-01', amountCents: 25000, inKind, moneyAccountId: acc('1000'), incomeAccountId: acc('4600') })).status).toBe(400);
    const goods = await admin.post('/donations', { donor, date: '2026-03-01', amountCents: 25000, inKind });
    expect(goods.status, JSON.stringify(goods.body)).toBe(201);
    expect(goods.body).toMatchObject({ inKind, journalNumber: null });
    const money = await admin.post('/donations', { personId: goods.body.personId, date: '2026-04-01', amountCents: 5000 });
    expect((await admin.post('/donation-receipts', { personId: goods.body.personId, donationIds: [goods.body.id, money.body.id] })).status).toBe(400);
    const run = await admin.post('/donation-receipts/annual', { year: 2026 });
    expect(run.body.issued).toBe(2);
    const templates = await ctx.db.selectFrom('donation_receipt').select(['template', 'kind', 'total_cents']).orderBy('total_cents').execute();
    expect(templates).toEqual([
      { template: 'BMF-Muster Geldzuwendung (Stand 2023)', kind: 'single', total_cents: 5000 },
      { template: 'BMF-Muster Sachzuwendung (Stand 2023)', kind: 'single', total_cents: 25000 },
    ]);
  });

  it('prints the signature only after the tax office was told, and never on gifts in kind', async () => {
    await admin.put('/donations/settings', settings);
    const png = (await import('./photos.ts')).PNG;
    await ctx.app.inject({ method: 'POST', url: '/api/v1/organization/signature', headers: { cookie, 'content-type': 'application/octet-stream' }, payload: png });
    expect((await admin.put('/organization/signature/signer', { signer: 'Erika Mustermann, Vorsitzende' })).status).toBe(200);

    // A stored signature alone changes nothing: without the notice the receipt stays as it was.
    const plain = await admin.post('/donations', { donor, date: '2026-03-05', amountCents: 25000, moneyAccountId: acc('1100'), incomeAccountId: acc('4100') });
    const before = await admin.post('/donation-receipts', { personId: plain.body.personId, donationIds: [plain.body.id] });
    expect(before.status).toBe(201);
    const sizeOf = async (id: string) => (await admin.get(`/donation-receipts/${id}/pdf`)).body.length;
    const plainSize = await sizeOf(before.body.id);

    await admin.put('/donations/settings', { ...settings, machineNotifiedOn: '2026-01-15' });
    expect((await admin.get('/donations/settings')).body.machineNotifiedOn).toBe('2026-01-15');
    const money = await admin.post('/donations', { donor, date: '2026-04-05', amountCents: 25000, moneyAccountId: acc('1100'), incomeAccountId: acc('4100') });
    const signed = await admin.post('/donation-receipts', { personId: money.body.personId, donationIds: [money.body.id] });
    expect(signed.status).toBe(201);
    expect(await sizeOf(signed.body.id)).toBeGreaterThan(plainSize);

    // R 10b.1 Abs. 4 Satz 3 keeps gifts in kind out of the procedure, so that receipt stays unsigned.
    const goods = await admin.post('/donations', { donor, date: '2026-05-05', amountCents: 8000, inKind: { description: 'Zehn Bälle', source: 'private', valuationDocs: true } });
    const kind = await admin.post('/donation-receipts', { personId: goods.body.personId, donationIds: [goods.body.id] });
    expect(kind.status).toBe(201);
    expect(await sizeOf(kind.body.id)).toBeLessThan(await sizeOf(signed.body.id));

    // Satz 3 nennt Aufwandsspenden in einem Atemzug mit Sachspenden: auch sie bleiben ohne aufgedruckte Unterschrift.
    const waived = await admin.post('/donations', { donor, date: '2026-06-05', amountCents: 25000, waiver: true, incomeAccountId: acc('4100'), expenseAccountId: acc('4200') });
    expect(waived.status, JSON.stringify(waived.body)).toBe(201);
    const effort = await admin.post('/donation-receipts', { personId: waived.body.personId, donationIds: [waived.body.id] });
    expect(effort.status).toBe(201);
    expect(await sizeOf(effort.body.id)).toBeLessThan(await sizeOf(signed.body.id));
  });

  it('prints the reproduced signature only with the name that belongs to it', async () => {
    const png = (await import('./photos.ts')).PNG;
    const upload = () => ctx.app.inject({ method: 'POST', url: '/api/v1/organization/signature', headers: { cookie, 'content-type': 'application/octet-stream' }, payload: png });
    const issue = async (date: string) => {
      const d = await admin.post('/donations', { donor, date, amountCents: 25000, moneyAccountId: acc('1100'), incomeAccountId: acc('4100') });
      const r = await admin.post('/donation-receipts', { personId: d.body.personId, donationIds: [d.body.id] });
      expect(r.status, JSON.stringify(r.body)).toBe(201);
      return (await admin.get(`/donation-receipts/${r.body.id}/pdf`)).body.length as number;
    };
    await admin.put('/donations/settings', { ...settings, signer: 'Max Handschrift, Kassenwart', machineNotifiedOn: '2026-01-15' });

    // No name, no printed signature: the typed name would stand beside a hand it may not belong to.
    expect((await admin.put('/organization/signature/signer', { signer: 'Erika Mustermann' })).status).toBe(409);
    await upload();
    expect((await admin.get('/organization')).body).toMatchObject({ hasSignature: true, signatureSigner: null });
    const unnamed = await issue('2026-03-05');

    expect((await admin.put('/organization/signature/signer', { signer: 'Erika Mustermann, Vorsitzende' })).status).toBe(200);
    expect((await admin.get('/organization')).body).toMatchObject({ signatureSigner: 'Erika Mustermann, Vorsitzende' });
    const named = await issue('2026-03-06');
    expect(named).toBeGreaterThan(unnamed);

    // A new image takes the name with it, so it never stays with somebody else's signature.
    await upload();
    expect((await admin.get('/organization')).body).toMatchObject({ hasSignature: true, signatureSigner: null });
    expect(await issue('2026-03-07')).toBeLessThan(named);
    await admin.put('/organization/signature/signer', { signer: 'Erika Mustermann, Vorsitzende' });
    await admin.del('/organization/signature');
    expect((await admin.get('/organization')).body).toMatchObject({ hasSignature: false, signatureSigner: null });
    expect((await admin.put('/organization/signature/signer', { signer: 'Erika Mustermann' })).status).toBe(409);
    const audit = await ctx.db.selectFrom('audit_event').select('action').where('action', '=', 'organization.signature_signer_set').execute();
    expect(audit.length).toBeGreaterThan(0);
  });

  it('needs the notice date in every save, so that leaving it out cannot switch the procedure off', async () => {
    const { machineNotifiedOn: _omitted, ...without } = settings;
    expect((await admin.put('/donations/settings', without)).status).toBe(400);
    expect((await admin.put('/donations/settings', { ...settings, machineNotifiedOn: '2026-01-15' })).status).toBe(200);
    expect((await admin.get('/donations/settings')).body.machineNotifiedOn).toBe('2026-01-15');
  });

  it('nimmt kein Anzeigedatum aus der Zukunft an', async () => {
    const future = new Date();
    future.setUTCFullYear(future.getUTCFullYear() + 1);
    const res = await admin.put('/donations/settings', { ...settings, machineNotifiedOn: future.toISOString().slice(0, 10) });
    expect(res.status, JSON.stringify(res.body)).toBe(400);
    // Nichts darf hängenbleiben: sonst stünde das Datum beim nächsten Druck doch auf der Bestätigung.
    expect((await admin.get('/donations/settings')).body.machineNotifiedOn).toBeNull();
  });

  it('sends receipts by e-mail with the PDF and collects the rest as one letter PDF', async () => {
    const year = currentYear() - 1;
    setMailer(null);
    await admin.put('/donations/settings', settings);
    const withMail = await admin.post('/donations', { donor: { ...donor, email: 'spender@example.org' }, date: `${year}-03-01`, amountCents: 10000 });
    const withoutMail = await admin.post('/donations', { donor: { ...donor, lastName: 'Papier' }, date: `${year}-03-02`, amountCents: 2000 });
    await admin.post('/donation-receipts/annual', { year });
    const receipts = (await admin.get(`/donation-receipts?year=${year}`)).body as { id: string; personId: string }[];
    expect(receipts).toHaveLength(2);
    // Two sends at once (double click): each receipt goes out once.
    const [sent, twin] = await Promise.all([admin.post('/donation-receipts/send', { receiptIds: receipts.map((r) => r.id) }), admin.post('/donation-receipts/send', { receiptIds: receipts.map((r) => r.id) })]);
    expect(sent.status, JSON.stringify(sent.body)).toBe(201);
    expect(sent.body.sent + twin.body.sent).toBe(1);
    expect((sent.body.sent ? sent : twin).body).toMatchObject({ sent: 1, alreadySent: 0, toPrint: [expect.objectContaining({ reason: 'keine E-Mail-Adresse' })] });
    expect((await admin.post('/donation-receipts/send', { receiptIds: receipts.map((r) => r.id) })).body.alreadySent).toBe(1);
    await processQueue(ctx.db);
    const found = (await (await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent('to:spender@example.org')}`)).json()).messages as { Subject: string; Attachments: number }[];
    expect(found[0]).toMatchObject({ Attachments: 1 });
    expect(found[0]!.Subject).toMatch(new RegExp(`^Deine Zuwendungsbestätigung ZB-${currentYear()}-`));
    const letters = await ctx.app.inject({ method: 'POST', url: '/api/v1/donation-receipts/letters.pdf', headers: { cookie, 'content-type': 'application/json' }, payload: { receiptIds: [sent.body.toPrint[0].receiptId] } });
    expect(letters.statusCode).toBe(200);
    expect(letters.rawPayload.subarray(0, 5).toString()).toBe('%PDF-');
    expect(withMail.status + withoutMail.status).toBe(402);
  });

  it('normalizes purposes up to 2000 chars, supports § 60a statute wording, and enforces a single DIN A4 page', async () => {
    const longPurposes = 'von Kunst und Kultur (§ 52 Abs. 2 Satz 1 Nr. 5 AO), der Jugendhilfe (§ 52 Abs. 2 Satz 1 Nr. 4 AO), der Hilfe für Zivilbeschädigte und Behinderte (§ 52 Abs. 2 Satz 1 Nr. 10 AO), internationaler Gesinnung, der Toleranz auf allen Gebieten der Kultur und des Völkerverständigungsgedankens (§ 52 Abs. 2 Satz 1 Nr. 13 AO), der Gleichberechtigung von Frauen und Männern (§ 52 Abs. 2 Satz 1 Nr. 18 AO) sowie der Hilfe für Menschen, die auf Grund ihrer geschlechtlichen Identität oder ihrer geschlechtlichen Orientierung diskriminiert werden (§ 52 Abs. 2 Satz 1 Nr. 10 AO)';
    const withNewlines = longPurposes.replace(', der Jugendhilfe', ',\n  der Jugendhilfe');
    const statutePurposes = 'Kunst und Kultur (§ 52 Abs. 2 Satz 1 Nr. 5 AO),\n  die Jugendhilfe (§ 52 Abs. 2 Satz 1 Nr. 4 AO)';
    const expectedStatute = 'Kunst und Kultur (§ 52 Abs. 2 Satz 1 Nr. 5 AO), die Jugendhilfe (§ 52 Abs. 2 Satz 1 Nr. 4 AO)';
    expect(longPurposes.length).toBeGreaterThan(500);
    expect((await admin.put('/donations/settings', { ...settings, kind: 'feststellung', period: null, purposes: 'x'.repeat(2001) })).status).toBe(400);
    const saved = await admin.put('/donations/settings', { ...settings, kind: 'feststellung', period: null, purposes: withNewlines, statutePurposes });
    expect(saved.status, JSON.stringify(saved.body)).toBe(200);
    expect(saved.body).toMatchObject({ purposes: longPurposes, statutePurposes: expectedStatute });
    expect((await admin.get('/donations/settings')).body).toMatchObject({ purposes: longPurposes, statutePurposes: expectedStatute });

    // Switching back to freistellung clears statutePurposes.
    const cleared = await admin.put('/donations/settings', { ...settings, purposes: longPurposes, statutePurposes: expectedStatute });
    expect(cleared.status, JSON.stringify(cleared.body)).toBe(200);
    expect(cleared.body.statutePurposes).toBeNull();

    // Switch back to feststellung and check exact PDF page counts.
    await admin.put('/donations/settings', { ...settings, kind: 'feststellung', period: null, purposes: longPurposes, statutePurposes: expectedStatute });
    const d1 = await admin.post('/donations', { donor, date: '2026-03-05', amountCents: 25000 });
    const rSingle = await admin.post('/donation-receipts', { personId: d1.body.personId, donationIds: [d1.body.id] });
    expect(rSingle.status, JSON.stringify(rSingle.body)).toBe(201);
    const pdfSingle = await ctx.app.inject({ url: `/api/v1/donation-receipts/${rSingle.body.id}/pdf`, headers: { cookie } });
    expect(pdfSingle.statusCode).toBe(200);
    expect((await PDFDocument.load(pdfSingle.rawPayload)).getPageCount()).toBe(1);

    // Collective receipt: 1 main page + 1 annex page = 2 pages.
    const d2 = await admin.post('/donations', { personId: d1.body.personId, date: '2026-04-05', amountCents: 10000 });
    const d3 = await admin.post('/donations', { personId: d1.body.personId, date: '2026-05-05', amountCents: 15000 });
    const rCollective = await admin.post('/donation-receipts', { personId: d1.body.personId, donationIds: [d2.body.id, d3.body.id] });
    expect(rCollective.status, JSON.stringify(rCollective.body)).toBe(201);
    const pdfCollective = await ctx.app.inject({ url: `/api/v1/donation-receipts/${rCollective.body.id}/pdf`, headers: { cookie } });
    expect(pdfCollective.statusCode).toBe(200);
    expect((await PDFDocument.load(pdfCollective.rawPayload)).getPageCount()).toBe(2);

    // In-kind receipt with 563-char purposes: 1 page.
    const dInKind = await admin.post('/donations', { personId: d1.body.personId, date: '2026-06-05', amountCents: 8000, inKind: { description: 'Zehn Bälle', source: 'private', valuationDocs: true } });
    const rInKind = await admin.post('/donation-receipts', { personId: d1.body.personId, donationIds: [dInKind.body.id] });
    expect(rInKind.status, JSON.stringify(rInKind.body)).toBe(201);
    const pdfInKind = await ctx.app.inject({ url: `/api/v1/donation-receipts/${rInKind.body.id}/pdf`, headers: { cookie } });
    expect(pdfInKind.statusCode).toBe(200);
    expect((await PDFDocument.load(pdfInKind.rawPayload)).getPageCount()).toBe(1);

    // Oversized purposes must fail with 409 receipt-too-long and roll back numbering.
    const tooLong = 'des Sports und der Kultur '.repeat(75).trim();
    expect(tooLong.length).toBeGreaterThan(1800);
    expect((await admin.put('/donations/settings', { ...settings, kind: 'feststellung', period: null, purposes: tooLong })).status).toBe(200);
    const d4 = await admin.post('/donations', { personId: d1.body.personId, date: '2026-07-05', amountCents: 5000 });
    const refused = await admin.post('/donation-receipts', { personId: d1.body.personId, donationIds: [d4.body.id] });
    expect(refused.status).toBe(409);
    expect(refused.body.type).toContain('receipt-too-long');
    expect((await admin.get('/donation-receipts?year=2026')).body).toHaveLength(3);

    // After shortening again, the next receipt number continues without a gap.
    await admin.put('/donations/settings', { ...settings, kind: 'feststellung', period: null, purposes: longPurposes });
    const rAfter = await admin.post('/donation-receipts', { personId: d1.body.personId, donationIds: [d4.body.id] });
    expect(rAfter.status, JSON.stringify(rAfter.body)).toBe(201);
    expect(rAfter.body.number).toMatch(/-0004$/);
  });
});
