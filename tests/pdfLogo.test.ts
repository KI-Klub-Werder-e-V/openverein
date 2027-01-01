import { decodePDFRawStream, PDFDict, PDFDocument, PDFName, PDFRawStream, PDFStream } from 'pdf-lib';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { config } from '../src/server/config.ts';
import { putBlob, sha256Of } from '../src/server/files/store.ts';
import sharp from 'sharp';
import { afterAll, expect, it, vi } from 'vitest';
import { memberListPdf } from '../src/server/members/lists.ts';
import { loadPdfLogo } from '../src/server/files/pdfLogo.ts';
import { client, reset, setupClub, testApp } from './helpers.ts';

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
  // The full name needs multiple lines alongside the logo on the first page.
  const clubName = 'Verein für generationsübergreifende Kultur, gemeinschaftliche Freizeitgestaltung und sportliche Begegnung in Musterstadt e. V.';
  const { cookie } = await setupClub(ctx.app, { clubName });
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
  const [page] = (await PDFDocument.load(archived)).getPages();
  const stream = page!.node.Contents();
  expect(stream).toBeInstanceOf(PDFRawStream);
  const commands = Buffer.from(decodePDFRawStream(stream as PDFRawStream).decode()).toString('ascii');
  // PDF text matrices use bottom-up coordinates. Above the address window only the club name is printed.
  const mm = 72 / 25.4;
  const headerLines = [...commands.matchAll(/1 0 0 1 ([\d.]+) ([\d.]+) Tm/g)]
    .filter((match) => page!.getHeight() - Number(match[2]) < 45 * mm);
  expect(headerLines.length).toBeGreaterThan(1);
  for (const line of headerLines) expect(Number(line[1])).toBeGreaterThanOrEqual((25 + 52 + 4) * mm - 0.01);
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

it.each(['missing', 'checksum', 'undecodable'] as const)('issues a PDF without its %s logo and logs the failure', async (failure) => {
  await reset(ctx.db);
  const { cookie } = await setupClub(ctx.app);
  const admin = client(ctx.app, { cookie });
  const member = await admin.post('/members', { firstName: 'Lina', lastName: 'Muster', joinDate: '2024-01-01' });
  const draft = await admin.post('/invoices', { memberId: member.body.id, lines: [{ text: 'Hallennutzung', unitCents: 500 }] });
  const directory = await mkdtemp(join(tmpdir(), 'openverein-logo-'));
  const previous = config.filesDir;
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    config.filesDir = directory;
    const png = await sharp({ create: { width: 20, height: 20, channels: 3, background: '#308080' } }).png().toBuffer();
    const res = await ctx.app.inject({ method: 'POST', url: '/api/v1/organization/logo', headers: { cookie, 'content-type': 'application/octet-stream' }, payload: png });
    expect(res.statusCode).toBe(200);
    const sha = sha256Of(png);
    const broken = Buffer.from('ungültige Bilddaten');
    const org = await ctx.db.selectFrom('organization').select(['id', 'logo_file_id']).executeTakeFirstOrThrow();
    const path = join(directory, org.id, sha.slice(0, 2), sha);
    if (failure === 'missing') await rm(path);
    if (failure === 'checksum') await writeFile(path, broken);
    if (failure === 'undecodable') await ctx.db.updateTable('file').set({ sha256: await putBlob(org.id, broken) }).where('id', '=', org.logo_file_id!).execute();

    expect((await admin.post(`/invoices/${draft.body.id}/issue`, {})).status).toBe(200);
    expect(warning).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ organizationId: org.id, error: expect.any(Error) }));
    const pdf = await ctx.app.inject({ url: `/api/v1/invoices/${draft.body.id}/pdf`, headers: { cookie } });
    expect(pdf.statusCode).toBe(200);
    expect(await imageWidths(pdf.rawPayload)).toEqual([[]]);
  } finally {
    warning.mockRestore();
    config.filesDir = previous;
    await rm(directory, { recursive: true, force: true });
  }
});

it('keeps the landscape list footer on its page with and without a logo', async () => {
  const logo = await sharp({ create: { width: 40, height: 40, channels: 3, background: '#308080' } }).png().toBuffer();
  const rows = Array.from({ length: 60 }, (_, i) => ({ number: String(i + 1), name: 'Testmitglied', address: 'Musterweg', groups: '' }));
  for (const mark of [undefined, logo]) {
    const pdf = await memberListPdf(rows, { club: 'Musterverein', title: 'Mitgliederliste', date: '01.12.2026', showEmail: false, showPhone: false, logo: mark });
    expect(await imageWidths(pdf)).toEqual(mark ? [['40'], ['40'], ['40']] : [[], [], []]);
  }
});
