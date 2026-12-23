import { PDFDict, PDFDocument, PDFName, PDFStream } from 'pdf-lib';
import sharp from 'sharp';
import { afterAll, expect, it } from 'vitest';
import { memberListPdf } from '../src/server/members/lists.ts';
import { loadPdfLogo } from '../src/server/files/pdfLogo.ts';
import { client, setupClub, testApp } from './helpers.ts';

const ctx = await testApp();
afterAll(() => ctx.close());

async function imageWidths(bytes: Buffer) {
  const doc = await PDFDocument.load(bytes);
  return doc.getPages().map((page) => {
    const images = page.node.Resources()?.lookupMaybe(PDFName.of('XObject'), PDFDict);
    return images?.entries().map(([, ref]) => doc.context.lookup(ref, PDFStream).dict.get(PDFName.of('Width'))?.toString()) ?? [];
  });
}

it('freezes the issuing club’s logo before the first download and uses the replacement for new documents', async () => {
  const { cookie } = await setupClub(ctx.app);
  const admin = client(ctx.app, { cookie });
  const member = await admin.post('/members', { firstName: 'Lina', lastName: 'Muster', joinDate: '2024-01-01' });
  const issue = async () => {
    const draft = await admin.post('/invoices', { memberId: member.body.id, lines: [{ text: 'Hallennutzung', unitCents: 500 }] });
    expect(draft.status).toBe(201);
    expect((await admin.post(`/invoices/${draft.body.id}/issue`, {})).status).toBe(200);
    return draft.body.id as string;
  };
  const download = async (id: string) => {
    const result = await ctx.app.inject({ url: `/api/v1/invoices/${id}/pdf`, headers: { cookie } });
    expect(result.statusCode).toBe(200);
    return result.rawPayload;
  };
  const upload = async (format: 'png' | 'webp' | 'jpeg', width: number) => {
    const bytes = await sharp({ create: { width, height: 24, channels: 4, background: '#10706080' } }).toFormat(format).toBuffer();
    const res = await ctx.app.inject({ method: 'POST', url: '/api/v1/organization/logo', headers: { cookie, 'content-type': 'application/octet-stream' }, payload: bytes });
    expect(res.statusCode).toBe(200);
  };
  const plain = await issue();
  await upload('webp', 84);
  const first = await issue();
  await upload('png', 30);
  const replacement = await issue();
  expect(await imageWidths(await download(plain))).toEqual([[]]);
  const archived = await download(first);
  expect(await imageWidths(archived)).toEqual([['84']]);
  expect(await imageWidths(await download(replacement))).toEqual([['30']]);

  await upload('jpeg', 72);
  expect(await imageWidths(await download(await issue()))).toEqual([['72']]);

  const own = await ctx.db.selectFrom('organization').select('logo_file_id').executeTakeFirstOrThrow();
  const other = await ctx.db.insertInto('organization').values({ name: 'Fiktiver Zweitverein', logo_file_id: own.logo_file_id }).returning('id').executeTakeFirstOrThrow();
  expect(await loadPdfLogo(ctx.db, other.id)).toBeUndefined();

  expect((await admin.del('/organization/logo')).status).toBe(200);
  expect(await download(first)).toEqual(archived);
  expect(await imageWidths(await download(await issue()))).toEqual([[]]);
});

it('keeps the landscape list footer on its page with and without a logo', async () => {
  const logo = await sharp({ create: { width: 40, height: 40, channels: 3, background: '#308080' } }).png().toBuffer();
  const rows = Array.from({ length: 60 }, (_, i) => ({ number: String(i + 1), name: 'Testmitglied', address: 'Musterweg', groups: '' }));
  for (const mark of [undefined, logo]) {
    const pdf = await memberListPdf(rows, { club: 'Musterverein', title: 'Mitgliederliste', date: '01.12.2026', showEmail: false, showPhone: false, logo: mark });
    expect(await imageWidths(pdf)).toEqual(mark ? [['40'], ['40'], ['40']] : [[], [], []]);
  }
});
