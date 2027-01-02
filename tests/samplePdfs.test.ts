import { PDFDocument } from 'pdf-lib';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { client, reset, setupClub, testApp, userWithRole } from './helpers.ts';

const ctx = await testApp();
afterAll(() => ctx.close());

let admin: ReturnType<typeof client>;
let cookie: string;

beforeEach(async () => {
  await reset(ctx.db);
  cookie = (await setupClub(ctx.app)).cookie;
  admin = client(ctx.app, { cookie });
  await admin.patch('/organization', {
    street: 'Platz 1',
    postalCode: '12345',
    city: 'Musterstadt',
    email: 'verein@example.org',
    iban: 'DE89370400440532013000',
    bic: 'COBADEFFXXX',
    bankName: 'Musterbank',
    invoiceCoverTemplate: 'Hallo {{vorname}}, hier kommt Deine Rechnung {{rechnungsnummer}} über {{betrag}}.',
    invoiceClosingTemplate: 'Vielen Dank für Deine Unterstützung von {{verein}}!',
  });
});

describe('sample PDF previews', () => {
  it('requires authentication on all sample PDF routes', async () => {
    expect((await ctx.app.inject({ method: 'GET', url: '/api/v1/organization/sample-invoice.pdf' })).statusCode).toBe(401);
    expect((await ctx.app.inject({ method: 'GET', url: '/api/v1/organization/sample-dunning.pdf' })).statusCode).toBe(401);
    expect((await ctx.app.inject({ method: 'GET', url: '/api/v1/organization/sample-mandate.pdf' })).statusCode).toBe(401);
    expect((await ctx.app.inject({ method: 'POST', url: '/api/v1/police-checks/sample-letter.pdf', payload: {} })).statusCode).toBe(401);
  });

  it('checks settings:read and proofs:read permissions', async () => {
    const trainerCookie = await userWithRole(ctx.app, cookie, 'Trainer:in');
    const trainer = client(ctx.app, { cookie: trainerCookie });
    expect((await trainer.get('/organization/sample-invoice.pdf')).status).toBe(403);
    expect((await trainer.get('/organization/sample-dunning.pdf')).status).toBe(403);
    expect((await trainer.get('/organization/sample-mandate.pdf')).status).toBe(403);
    expect((await trainer.post('/police-checks/sample-letter.pdf', {})).status).toBe(403);
  });

  it('renders a 1-page sample invoice without creating invoices or consuming numbers', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/v1/organization/sample-invoice.pdf', headers: { cookie } });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.rawPayload.subarray(0, 5).toString()).toBe('%PDF-');
    expect((await PDFDocument.load(res.rawPayload)).getPageCount()).toBe(1);
    const invoices = await ctx.db.selectFrom('invoice').select('id').execute();
    const seqs = await ctx.db.selectFrom('number_sequence').select('kind').execute();
    expect(invoices).toHaveLength(0);
    expect(seqs).toHaveLength(0);
  });

  it('renders a 1-page sample dunning letter for default and specific levels', async () => {
    const def = await ctx.app.inject({ method: 'GET', url: '/api/v1/organization/sample-dunning.pdf', headers: { cookie } });
    expect(def.statusCode).toBe(200);
    expect(def.headers['content-type']).toBe('application/pdf');
    expect((await PDFDocument.load(def.rawPayload)).getPageCount()).toBe(1);

    const lvl2 = await ctx.app.inject({ method: 'GET', url: '/api/v1/organization/sample-dunning.pdf?level=2', headers: { cookie } });
    expect(lvl2.statusCode).toBe(200);
    expect(lvl2.headers['content-type']).toBe('application/pdf');
    expect((await PDFDocument.load(lvl2.rawPayload)).getPageCount()).toBe(1);
  });

  it('refuses the sample SEPA mandate without creditor ID and renders it once configured', async () => {
    const missing = await ctx.app.inject({ method: 'GET', url: '/api/v1/organization/sample-mandate.pdf', headers: { cookie } });
    expect(missing.statusCode).toBe(409);
    expect(missing.json().type).toContain('creditor-id-missing');

    const patched = await admin.patch('/organization', { creditorId: 'DE98ZZZ09999999999' });
    expect(patched.status, JSON.stringify(patched.body)).toBe(200);

    const ok = await ctx.app.inject({ method: 'GET', url: '/api/v1/organization/sample-mandate.pdf', headers: { cookie } });
    expect(ok.statusCode).toBe(200);
    expect(ok.headers['content-type']).toBe('application/pdf');
    expect((await PDFDocument.load(ok.rawPayload)).getPageCount()).toBe(1);
  });

  it('renders a 1-page sample police-check letter without writing an audit entry', async () => {
    const saved = await ctx.app.inject({ method: 'POST', url: '/api/v1/police-checks/sample-letter.pdf', headers: { cookie }, payload: {} });
    expect(saved.statusCode).toBe(200);
    expect(saved.headers['content-type']).toBe('application/pdf');
    expect((await PDFDocument.load(saved.rawPayload)).getPageCount()).toBe(1);

    const custom = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/police-checks/sample-letter.pdf',
      headers: { cookie },
      payload: {
        letterTemplate: 'Eigener Testtext für {{name}} ({{taetigkeit}}) nach § 30a Abs. 2 BZRG, Vorbemerkung 1.1.3.',
        letterActivity: 'Jugendleitung',
        signature: false,
      },
    });
    expect(custom.statusCode).toBe(200);
    expect(custom.headers['content-type']).toBe('application/pdf');
    expect((await PDFDocument.load(custom.rawPayload)).getPageCount()).toBe(1);

    const printed = await ctx.db.selectFrom('audit_event').select('id').where('action', '=', 'police_check.letters_printed').execute();
    expect(printed).toHaveLength(0);
  });
});
