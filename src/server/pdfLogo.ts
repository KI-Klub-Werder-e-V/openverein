import type PDFDocument from 'pdfkit';

/** Place the club mark in the existing top margin, including pages created by flowing text.
 * A data URI lets PDFKit reuse a single image object across the document. */
export function drawPdfLogo(doc: InstanceType<typeof PDFDocument>, logo?: Buffer, firstPage?: { right: number; top: number; width: number; height: number }) {
  if (!logo) return;
  const image = `data:image/png;base64,${logo.toString('base64')}`;
  const mm = 72 / 25.4;
  const compact = { right: doc.page.width - doc.page.margins.right, top: 5 * mm, width: 42 * mm, height: 9 * mm };
  const draw = (box: typeof compact) => doc.image(image, box.right - box.width, box.top,
    { fit: [box.width, box.height], align: 'right', valign: 'center' });
  draw(firstPage ?? compact);
  doc.on('pageAdded', () => draw(compact));
}
