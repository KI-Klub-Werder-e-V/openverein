import { drawPdfLogo } from './pdfLogo.ts';
import PDFDocument from 'pdfkit';
import { FONT, FONT_BOLD } from './invoices/pdf.ts';

export const mm = (v: number) => (v * 72) / 25.4;
export const INK = '#14202e';
export const MUTED = '#5f6874';

export interface LetterheadOrg {
  logo?: Buffer;
  name: string;
  street: string | null;
  postalCode: string | null;
  city: string | null;
  isDemo: boolean;
  watermark?: string;
}

/**
 * Letterhead, sender line, address window and date block as on invoices (DIN 5008 form B); returns the document
 * with the geometry its body needs. `meta` fills the block right of the window (date, membership number …);
 * rows without a value are left out.
 */
export function letterhead(org: LetterheadOrg, recipientLines: string[], title: string, meta: [string, string | null][], docTitle?: string) {
  const doc = new PDFDocument({ bufferPages: true, size: 'A4', margins: { top: mm(20), left: mm(25), right: mm(20), bottom: mm(15) }, info: { Title: docTitle ?? title, Author: org.name } });
  drawPdfLogo(doc, org.logo);
  doc.registerFont('text', FONT);
  doc.registerFont('bold', FONT_BOLD);
  const chunks: Buffer[] = [];
  doc.on('data', (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
  const left = mm(25);
  const right = doc.page.width - mm(20);
  const width = right - left;
  const place = [org.postalCode, org.city].filter(Boolean).join(' ');
  function draw(recipientLines: string[], title: string) {
    const mark = org.watermark ?? (org.isDemo ? 'DEMO' : undefined);
    if (mark) {
      doc.save().rotate(-35, { origin: [doc.page.width / 2, doc.page.height / 2] }).font('bold').fontSize(80).fillColor('#f2c230').opacity(0.25)
        .text(mark, 0, doc.page.height / 2 - 60, { width: doc.page.width, align: 'center' }).restore().opacity(1);
    }
    doc.font('bold').fontSize(13).fillColor(INK).text(org.name, left, mm(15), { width, align: 'right' });
    doc.font('text').fontSize(7).fillColor(MUTED).text([org.name, org.street, place].filter(Boolean).join(' · '), mm(20), mm(47), { width: mm(85), lineBreak: false, ellipsis: true });
    doc.font('text').fontSize(10).fillColor(INK).text(recipientLines.join('\n'), mm(20), mm(53), { width: mm(85) });
    let y = mm(50);
    for (const [k, v] of meta.filter(([, v]) => v)) {
      doc.font('text').fontSize(9).fillColor(MUTED).text(k, mm(125), y, { width: mm(30) });
      doc.font('text').fontSize(9).fillColor(INK).text(v!, mm(155), y, { width: right - mm(155), align: 'right' });
      y = Math.max(y + 13, doc.y);
    }
    doc.font('bold').fontSize(15).fillColor(INK).text(title, left, mm(100), { width });
  }
  draw(recipientLines, title);
  function nextLetter(lines: string[], subject: string) {
    doc.flushPages();
    doc.addPage();
    draw(lines, subject);
  }
  return { doc, done, nextLetter, left, right, width, address: [org.street, place].filter(Boolean).join(', ') };
}

/** Label and value rows in two columns, starting at y; returns the y below the last row. */
export function facts(doc: PDFKit.PDFDocument, left: number, width: number, y: number, rows: [string, string][]) {
  for (const [k, v] of rows) {
    doc.font('text').fontSize(8).fillColor(MUTED).text(k, left, y + 1, { width: mm(45) });
    doc.font('text').fontSize(10).fillColor(INK).text(v, left + mm(47), y, { width: width - mm(47) });
    y = doc.y + 4;
  }
  return y;
}

/** A rule to write on with a small caption below it, pre-filled where the value is known. */
export function fieldLine(doc: PDFKit.PDFDocument, x: number, y: number, w: number, caption: string, text = '') {
  if (text) doc.font('text').fontSize(10.5).fillColor(INK).text(text, x + 2, y - 13, { width: w - 4, lineBreak: false, ellipsis: true });
  doc.moveTo(x, y).lineTo(x + w, y).lineWidth(0.5).strokeColor(INK).stroke();
  doc.font('text').fontSize(7.5).fillColor(MUTED).text(caption, x, y + 2, { width: w });
}
