import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { renderInvoicePdf, type PdfInvoice } from '../src/server/invoices/pdf.ts';

/** Zählt die Seiten, auf denen in Fußzeilengröße (7,5 pt) gesetzt wird. */
function seitenMitFusszeile(pdf: Buffer) {
  const roh = pdf.toString('latin1');
  let treffer = 0;
  for (const m of roh.matchAll(/stream\r?\n/g)) {
    const von = m.index + m[0].length;
    try {
      if (/7\.5 Tf/.test(inflateSync(pdf.subarray(von, roh.indexOf('endstream', von))).toString('latin1'))) treffer++;
    } catch {
      // Kein Flate-Strom (Schriftdatei, Bild): übergehen.
    }
  }
  return treffer;
}

const rechnung = (anzahl: number): PdfInvoice => ({
  title: 'Rechnung',
  number: 'RE-2026-0001',
  issueDate: '2026-12-14',
  dueDate: '2026-12-28',
  membershipNumber: '4711',
  recipientLines: ['Bea Betreuerin', 'Lindenweg 3', '14542 Werder'],
  coverText: null,
  lines: Array.from({ length: anzahl }, (_, i) => ({ text: `Position ${i + 1}`, quantity: 1, unitCents: 500, totalCents: 500, taxRate: 0 })),
  totalCents: anzahl * 500,
  negative: false,
  paymentText: 'Bitte überweise bis zum 28.12.2026.',
  epc: null,
  org: { name: 'SV Lindenhof 1921 e.V.', street: 'Am Sportplatz 1', postalCode: '14542', city: 'Werder', email: 'kasse@lindenhof.example', iban: 'DE02120300000000202051', bic: 'BYLADEM1001', bankName: 'Sparkasse' },
  demo: false,
});

describe('Rechnungs-PDF', () => {
  it('setzt die Fußzeile auf jede Seite, nicht nur auf die letzte', async () => {
    const pdf = await renderInvoicePdf(rechnung(60));
    // 60 Positionen füllen drei Seiten. Ohne bufferPages kannte pdfkit nur die
    // gerade offene Seite, und die Schleife über bufferedPageRange() schrieb die
    // Fußzeile allein auf die letzte: Seite 1 und 2 trugen weder Absender noch IBAN.
    expect(seitenMitFusszeile(pdf)).toBe(3);
  });

  it('setzt sie auch auf der einseitigen Rechnung', async () => {
    expect(seitenMitFusszeile(await renderInvoicePdf(rechnung(3)))).toBe(1);
  });
});
