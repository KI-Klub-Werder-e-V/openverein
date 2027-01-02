import { loadPdfLogo } from '../files/pdfLogo.ts';
import { drawPdfLogo } from '../pdfLogo.ts';
import PDFDocument from 'pdfkit';
import { formatDate } from '../../shared/dates.ts';
import type { Db } from '../db.ts';
import { orgToday } from '../members/query.ts';
import { FONT, FONT_BOLD, formatIban } from './pdf.ts';
import type { IssueSnapshot } from './service.ts';
import { euro } from '../../shared/fees.ts';

const mm = (v: number) => (v * 72) / 25.4;

export interface DunningPdf {
  logo?: Buffer;
  org: { name: string; street: string | null; postalCode: string | null; city: string | null; iban: string | null; bic: string | null };
  today: string;
  number: string;
  issueDate: string;
  dueDate: string | null;
  totalCents: number;
  openCents: number;
  recipientName: string;
  recipientLines: string[];
  label: string;
  feeCents: number;
  feeNumber: string | null;
  demo: boolean;
  watermark?: string;
}

export async function renderDunningPdf(d: DunningPdf): Promise<Buffer> {
  const payBy = formatDate(new Date(Date.parse(`${d.today}T00:00:00Z`) + 14 * 86_400_000).toISOString().slice(0, 10));
  const doc = new PDFDocument({ size: 'A4', margins: { top: mm(20), left: mm(25), right: mm(20), bottom: mm(20) }, info: { Title: `${d.label} ${d.number}`, Author: d.org.name } });
  drawPdfLogo(doc, d.logo);
  doc.registerFont('text', FONT);
  doc.registerFont('bold', FONT_BOLD);
  const left = mm(25);
  const width = doc.page.width - mm(45);
  const ink = '#14202e';
  const muted = '#5f6874';
  const mark = d.watermark ?? (d.demo ? 'DEMO' : undefined);
  if (mark) doc.save().rotate(-35, { origin: [doc.page.width / 2, doc.page.height / 2] }).font('bold').fontSize(80).fillColor('#f2c230').opacity(0.25).text(mark, 0, doc.page.height / 2 - 60, { width: doc.page.width, align: 'center' }).restore().opacity(1);
  doc.font('bold').fontSize(13).fillColor(ink).text(d.org.name, left, mm(15), { width, align: 'right' });
  const sender = [d.org.name, d.org.street, [d.org.postalCode, d.org.city].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
  doc.font('text').fontSize(7).fillColor(muted).text(sender, mm(20), mm(47), { width: mm(85), lineBreak: false, ellipsis: true });
  doc.font('text').fontSize(10).fillColor(ink).text(d.recipientLines.join('\n'), mm(20), mm(53), { width: mm(85) });
  doc.font('text').fontSize(9).fillColor(muted).text(`${d.org.city ?? ''}, ${formatDate(d.today)}`, mm(125), mm(53), { width: width - mm(100), align: 'right' });
  doc.font('bold').fontSize(14).fillColor(ink).text(`${d.label} zur Rechnung ${d.number}`, left, mm(100), { width });
  doc.moveDown(1).font('text').fontSize(10.5).fillColor(ink);
  const first = d.recipientName.split(' ')[0];
  doc.text(`Hallo ${first},`, { width });
  doc.moveDown(0.6).text(`unsere Rechnung ${d.number} vom ${formatDate(d.issueDate)} über ${euro(d.totalCents)} war am ${d.dueDate ? formatDate(d.dueDate) : '…'} fällig. Bei uns sind davon noch ${euro(d.openCents)} offen.`, { width, lineGap: 2 });
  if (d.feeCents > 0) doc.moveDown(0.6).text(`Für diese Mahnung berechnen wir ${euro(d.feeCents)}${d.feeNumber ? ` (Rechnung ${d.feeNumber})` : ''}.`, { width });
  doc.moveDown(0.6).text(d.org.iban ? `Bitte überweise den offenen Betrag bis zum ${payBy} auf unser Konto ${formatIban(d.org.iban)}${d.org.bic ? ` (BIC ${d.org.bic})` : ''}. Verwendungszweck: ${d.number}.` : `Bitte zahle den offenen Betrag bis zum ${payBy}. Verwendungszweck: ${d.number}.`, { width, lineGap: 2 });
  doc.moveDown(0.6).text('Falls Du inzwischen bezahlt hast, betrachte dieses Schreiben bitte als gegenstandslos.', { width });
  doc.moveDown(1.2).text('Viele Grüße', { width });
  doc.text(d.org.name, { width });
  doc.end();
  return new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
}

/**
 * A printed reminder for an open invoice at its latest dunning level: address in the DIN 5008 window, the open
 * amount, the dunning fee invoice if any, and how to pay. Rendered on demand (the reminder itself is the event log).
 */
export async function dunningLetterPdf(db: Db, organizationId: string, invoiceId: string, opts: { logo?: Buffer } = {}): Promise<{ pdf: Buffer; postalCode: string; number: string; feeCents: number }> {
  const today = await orgToday(db, organizationId);
  const inv = await db.selectFrom('invoice').selectAll().where('id', '=', invoiceId).where('organization_id', '=', organizationId).executeTakeFirstOrThrow();
  const org = await db.selectFrom('organization').selectAll().where('id', '=', organizationId).executeTakeFirstOrThrow();
  const dun = await db.selectFrom('dunning_event').leftJoin('invoice as fee', 'fee.id', 'dunning_event.fee_invoice_id').select(['dunning_event.label', 'dunning_event.fee_cents', 'fee.number as fee_number', 'fee.status as fee_status', 'fee.total_cents as fee_total', 'fee.paid_cents as fee_paid']).where('dunning_event.invoice_id', '=', invoiceId).orderBy('dunning_event.level', 'desc').executeTakeFirst();
  const snap = inv.recipient as IssueSnapshot;
  // The fee as it stands now: a cancelled fee invoice is not claimed, a partly paid one with what is still open.
  const feeOpen = !dun || Number(dun.fee_cents) <= 0 ? 0 : dun.fee_number ? (dun.fee_status === 'cancelled' || dun.fee_status === 'written_off' ? 0 : Number(dun.fee_total) - Number(dun.fee_paid)) : Number(dun.fee_cents);
  const pdf = await renderDunningPdf({
    logo: 'logo' in opts ? opts.logo : await loadPdfLogo(db, organizationId),
    org: { name: org.name, street: org.street, postalCode: org.postal_code, city: org.city, iban: org.iban, bic: org.bic },
    today,
    number: inv.number!,
    issueDate: inv.issue_date!,
    dueDate: inv.due_date,
    totalCents: Number(inv.total_cents),
    openCents: Number(inv.total_cents) - Number(inv.paid_cents),
    recipientName: snap.recipient.name,
    recipientLines: snap.recipient.lines,
    label: dun?.label ?? 'Zahlungserinnerung',
    feeCents: feeOpen,
    feeNumber: dun?.fee_number ?? null,
    demo: org.is_demo,
  });
  return { pdf, number: inv.number!, postalCode: snap.recipient.lines.join(' ').match(/\b\d{5}\b/)?.[0] ?? '99999z', feeCents: feeOpen };
}
