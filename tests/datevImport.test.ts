import { readFileSync } from 'node:fs';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { client, enrollTotp, reset, setupClub, testApp, userWithRole } from './helpers.ts';

const ctx = await testApp();
afterAll(() => ctx.close());

const read = (name: string, encoding: 'utf-8' | 'windows-1252') => new TextDecoder(encoding).decode(readFileSync(new URL(`./fixtures/datev/${name}`, import.meta.url)));
const chart = read('Kontenplan.csv', 'utf-8');
const batch = read('EXTF_Buchungsstapel_2026.csv', 'windows-1252');

let admin: ReturnType<typeof client>;
let adminCookie: string;
beforeEach(async () => {
  await reset(ctx.db);
  adminCookie = (await setupClub(ctx.app)).cookie;
  admin = client(ctx.app, { cookie: adminCookie });
});

const importChart = async (content = chart) => {
  const p = await admin.post('/ledger/accounts/import/preview', { fileName: 'Kontenplan.csv', content });
  expect(p.status, JSON.stringify(p.body)).toBe(200);
  const r = await admin.post('/ledger/accounts/import', { fileName: 'Kontenplan.csv', content, planHash: p.body.planHash });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return p.body;
};
const importBatch = async (content = batch) => {
  const p = await admin.post('/ledger/imports/datev/preview', { fileName: 'EXTF.csv', content });
  expect(p.status, JSON.stringify(p.body)).toBe(200);
  const r = await admin.post('/ledger/imports/datev', { fileName: 'EXTF.csv', content, planHash: p.body.planHash });
  return { preview: p.body, run: r };
};

describe('chart of accounts CSV', () => {
  it('previews new, changed, unchanged and conflicting accounts, writes only on confirm, and round-trips', async () => {
    const file = 'Konto;Bezeichnung;Art;DATEV-Konto\r\n4000;Beiträge;Einnahmen;4000\r\n4020;Kursbeiträge;Einnahmen;4020\r\n1100;Bank;Einnahmen;1800\r\n1000;Kasse;;\r\n4030;;Einnahmen;\r\n4040;Zu lang;Einnahmen;40400\r\n';
    const p = (await admin.post('/ledger/accounts/import/preview', { content: file })).body;
    const by = (n: string) => p.rows.find((r: { number: string }) => r.number === n);
    expect(by('4000')).toMatchObject({ action: 'update', changes: [{ field: 'Bezeichnung', before: 'Mitgliedsbeiträge', after: 'Beiträge' }, { field: 'DATEV-Konto', before: '—', after: '4000' }] });
    expect(by('4020').action).toBe('create');
    expect(by('1100').action).toBe('conflict');
    expect(by('1000').action).toBe('skip');
    expect(by('4030').action).toBe('error');
    expect(by('4040').messages.join(' ')).toMatch(/Sachkontenlänge 4/);
    expect(p.counts).toEqual({ create: 1, update: 1, skip: 1, conflict: 1, error: 2 });
    // Nothing written by the dry run.
    expect((await admin.get('/ledger/accounts')).body.find((a: { number: string }) => a.number === '4020')).toBeUndefined();
    // A stale plan is refused.
    expect((await admin.post('/ledger/accounts/import', { content: file, planHash: 'x' })).status).toBe(409);
    await admin.post('/ledger/accounts/import', { content: file, planHash: p.planHash });
    const accounts = (await admin.get('/ledger/accounts')).body as { number: string; name: string; kind: string; datevNumber: string | null }[];
    expect(accounts.find((a) => a.number === '4000')).toMatchObject({ name: 'Beiträge', datevNumber: '4000' });
    expect(accounts.find((a) => a.number === '4020')).toMatchObject({ kind: 'income', datevNumber: '4020' });
    expect(accounts.find((a) => a.number === '1100')).toMatchObject({ kind: 'money' });
    const events = await ctx.db.selectFrom('audit_event').select('action').where('action', 'like', 'ledger.account%').execute();
    expect(events.map((e) => e.action).sort()).toEqual(['ledger.account_created', 'ledger.account_updated', 'ledger.accounts_imported']);

    const csv = await ctx.app.inject({ method: 'GET', url: '/api/v1/ledger/accounts.csv', headers: { cookie: adminCookie } });
    expect(csv.statusCode).toBe(200);
    expect(csv.body).toMatch(/^\uFEFFKonto;Bezeichnung;Art;Sphäre;DATEV-Konto;aktiv;ausgeblendet\r\n1000;"Kasse";Geldkonto;Ideeller Bereich;;ja;nein\r\n/);
    const again = (await admin.post('/ledger/accounts/import/preview', { content: csv.body })).body;
    expect(again.counts).toMatchObject({ create: 0, update: 0, conflict: 0, error: 0 });
  });

  it('never deletes accounts and retires through "aktiv"', async () => {
    await importChart('Konto;aktiv\r\n6900;nein\r\n');
    const accounts = (await admin.get('/ledger/accounts')).body as { number: string; retired: boolean }[];
    expect(accounts.find((a) => a.number === '6900')!.retired).toBe(true);
    expect(accounts.length).toBeGreaterThan(20);
  });
});

describe('DATEV Buchungsstapel import', () => {
  it('books opening balances and the current year so balances and EÜR are right, with per-line errors', async () => {
    await importChart();
    const { preview, run } = await importBatch();
    expect(preview.header).toMatchObject({ from: '2026-01-01', to: '2026-02-28' });
    expect(preview.counts).toEqual({ create: 6, skip: 0, error: 1 });
    expect(preview.newAccount).toBe('9000 Saldenvorträge');
    expect(preview.rows.find((r: { line: number }) => r.line === 8).messages.join(' ')).toMatch(/Konto 4711 gibt es im Kontenplan nicht/);
    expect(run.status, JSON.stringify(run.body)).toBe(201);
    expect(run.body).toMatchObject({ entryCount: 6, rolledBackAt: null, closed: false });

    const entries = (await admin.get('/ledger/entries?from=2026-01-01&to=2026-12-31')).body as { source: string; lines: { accountNumber: string; debitCents: number; creditCents: number; sphere: string }[] }[];
    expect(entries.every((e) => e.source === 'import')).toBe(true);
    const balances = (await admin.get('/ledger/reports/balances?from=2026-01-01&to=2026-12-31')).body as { number: string; closingCents: number }[];
    const bal = (n: string) => balances.find((b) => b.number === n)!.closingCents;
    expect(bal('1100')).toBe(180000 + 11900 - 60000 + 480000);
    expect(bal('1000')).toBe(20000 + 23800);
    expect(bal('9000')).toBe(-200000);
    const euer = (await admin.get('/ledger/reports/euer?from=2026-01-01&to=2026-12-31')).body;
    expect(euer.totals).toEqual({ incomeCents: 10000 + 480000 + 20000, expenseCents: 60000, resultCents: 450000 });
    expect(euer.vat.outputCents).toBe(1900 + 3800);
    expect(euer.spheres.find((s: { sphere: string }) => s.sphere === 'zweck').incomeCents).toBe(10000);
    expect(euer.spheres.find((s: { sphere: string }) => s.sphere === 'wirtschaft').incomeCents).toBe(20000);
    expect(await ctx.db.selectFrom('audit_event').select('id').where('action', '=', 'import.datev').execute()).toHaveLength(1);
    // The member import does not list or roll back ledger runs.
    expect((await admin.get('/imports')).body).toEqual([]);
    expect((await admin.post(`/imports/${run.body.id}/rollback`, {})).status).toBe(404);
  });

  it('imports the same file only once, and again after a rollback', async () => {
    await importChart();
    const first = await importBatch();
    const again = (await admin.post('/ledger/imports/datev/preview', { content: batch })).body;
    expect(again.counts).toEqual({ create: 0, skip: 6, error: 1 });
    expect(again.alreadyImportedAt).not.toBeNull();
    expect((await admin.post('/ledger/imports/datev', { content: batch, planHash: again.planHash })).status).toBe(409);

    const back = await admin.post(`/ledger/imports/${first.run.body.id}/rollback`, {});
    expect(back.status, JSON.stringify(back.body)).toBe(200);
    expect(back.body.rolledBackAt).not.toBeNull();
    const euer = (await admin.get('/ledger/reports/euer?from=2026-01-01&to=2026-12-31')).body;
    expect(euer.totals.incomeCents).toBe(0);
    const entries = (await admin.get('/ledger/entries?from=2026-01-01&to=2026-12-31')).body as { source: string }[];
    expect(entries.filter((e) => e.source === 'reversal')).toHaveLength(6);
    expect((await admin.post(`/ledger/imports/${first.run.body.id}/rollback`, {})).status).toBe(409);

    const third = await importBatch();
    expect(third.preview.counts.create).toBe(6);
    expect(third.preview.newAccount).toBeNull(); // 9000 exists since the first run
    expect(third.run.status).toBe(201);
  });

  it('never writes into the closed period and refuses a rollback once the period is closed', async () => {
    await importChart();
    expect((await admin.post('/ledger/lock', { lockDate: '2026-01-15' })).status).toBe(200);
    const { preview, run } = await importBatch();
    expect(preview.counts).toEqual({ create: 3, skip: 0, error: 4 });
    expect(preview.rows.filter((r: { messages: string[] }) => r.messages.some((m) => /abgeschlossenen Zeitraum \(bis 15\.01\.2026\)/.test(m)))).toHaveLength(3);
    expect(run.status).toBe(201);
    expect((await admin.post('/ledger/lock', { lockDate: '2026-01-31' })).status).toBe(200);
    expect((await admin.get('/ledger/imports')).body[0].closed).toBe(true);
    const back = await admin.post(`/ledger/imports/${run.body.id}/rollback`, {});
    expect(back.status).toBe(409);
    expect(back.body.detail).toMatch(/2 Buchungen liegen im abgeschlossenen Zeitraum/);
  });

  it('rejects files that are not a booking batch and needs ledger write rights club-wide', async () => {
    expect((await admin.post('/ledger/imports/datev/preview', { content: chart })).status).toBe(400);
    const auditor = client(ctx.app, { cookie: await userWithRole(ctx.app, adminCookie, 'Kassenprüfung') });
    expect((await auditor.get('/ledger/imports')).status).toBe(200);
    expect((await auditor.post('/ledger/imports/datev/preview', { content: batch })).status).toBe(403);
    expect((await auditor.post('/ledger/accounts/import/preview', { content: chart })).status).toBe(403);
  });

  it('keeps clubs apart', async () => {
    await importChart();
    const { run } = await importBatch();
    const { createClub } = await import('../src/server/routes/auth.ts');
    const { hashPassword } = await import('../src/server/auth/password.ts');
    await ctx.db.transaction().execute((tx) => hashPassword('ein-sehr-langes-passwort').then((passwordHash) => createClub(tx, { name: 'Anderer Verein', isDemo: false, hostname: null, admin: { email: 'fremd@example.org', name: 'Fremd Admin', passwordHash } })));
    const login = await ctx.app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: 'fremd@example.org', password: 'ein-sehr-langes-passwort' } });
    const cookie = String(login.headers['set-cookie']).split(';')[0]!;
    await enrollTotp(ctx.app, cookie);
    const other = client(ctx.app, { cookie });
    expect((await other.get('/ledger/imports')).body).toEqual([]);
    expect((await other.post(`/ledger/imports/${run.body.id}/rollback`, {})).status).toBe(404);
    // The other club has no DATEV numbers yet: its dry run finds none of the accounts and imports nothing silently.
    const p = (await other.post('/ledger/imports/datev/preview', { content: batch })).body;
    expect(p.counts.skip).toBe(0);
    expect(p.counts.error).toBeGreaterThan(0);
  });
});
