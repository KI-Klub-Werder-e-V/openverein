import { crc32, deflateSync } from 'node:zlib';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { parseSignature } from '../src/server/applications/signature.ts';
import { setMailer } from '../src/server/mail/transport.ts';
import { client, reset, setupClub, testApp } from './helpers.ts';

const ctx = await testApp();
afterAll(() => ctx.close());

/** An 8-bit RGBA PNG, as a canvas exports it. */
function png(w: number, h: number, rgba: [number, number, number, number]) {
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
    const out = Buffer.alloc(4 + body.length + 4);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), 4 + body.length);
    return out;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc(h * (1 + w * 4));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) Buffer.from(rgba).copy(raw, y * (1 + w * 4) + 1 + x * 4);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const dataUrl = (b: Buffer) => `data:image/png;base64,${b.toString('base64')}`;
const INK = dataUrl(png(1, 1, [20, 32, 46, 255]));

let admin: ReturnType<typeof client>;
let cookie: string;
beforeEach(async () => {
  await reset(ctx.db);
  setMailer(null);
  cookie = (await setupClub(ctx.app)).cookie;
  admin = client(ctx.app, { cookie });
  await admin.patch('/organization', { creditorId: 'DE98ZZZ09999999999', mandateSignature: 'required' });
  expect((await admin.post('/application-forms', { slug: 'mitmachen', title: 'Mitglied werden', consentText: 'Ich erkenne die Satzung an.' })).status).toBe(201);
});

const person = { firstName: 'Sina', lastName: 'Signum', birthDate: '1990-05-02', email: 'sina@example.org', street: 'Am Bad 3', postalCode: '12345', city: 'Musterstadt', mandate: { accountHolder: 'Sina Signum', iban: 'DE02 1203 0000 0000 2020 51' } };

/** One form token for several tries: refused submissions store nothing, so the token stays unused. Each call gets its own IP (the endpoint allows 10 per 10 minutes). */
async function tryer() {
  const token = (await ctx.app.inject({ method: 'GET', url: '/api/v1/public/forms/mitmachen' })).json().token;
  await new Promise((r) => setTimeout(r, 3100));
  let n = 0;
  return (signature?: string) => ctx.app.inject({ method: 'POST', url: '/api/v1/public/forms/mitmachen/submit', remoteAddress: `203.0.113.${++n}`, payload: { token, consent: true, data: person, signature } });
}

describe('mandate signature', () => {
  it('refuses unusable images at the trust boundary', () => {
    expect(parseSignature('data:image/jpeg;base64,AAAA')).toEqual({ error: 'Die Unterschrift muss ein PNG-Bild sein.' });
    expect(parseSignature(dataUrl(Buffer.from('GIF89a not a png at all')))).toHaveProperty('error', 'Die Unterschrift ist kein gültiges PNG-Bild.');
    expect(parseSignature(dataUrl(Buffer.alloc(200_001)))).toHaveProperty('error', 'Die Unterschrift ist zu groß.');
    expect(parseSignature(dataUrl(png(40, 20, [0, 0, 0, 0])))).toHaveProperty('error', 'Die Unterschrift ist leer.');
    expect(parseSignature(dataUrl(png(3000, 1, [0, 0, 0, 255])))).toHaveProperty('error');
    expect(parseSignature(INK)).toHaveProperty('png');
  });

  it('refuses a missing or invalid signature when the club requires one', async () => {
    expect((await (await ctx.app.inject({ method: 'GET', url: '/api/v1/public/forms/mitmachen' })).json()).signature).toBe('required');
    const submit = await tryer();
    const missing = await submit();
    expect(missing.statusCode, missing.body).toBe(400);
    expect(missing.json().errors[0].field).toBe('signature');
    const broken = await submit(dataUrl(Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3])));
    expect(broken.statusCode).toBe(400);
    expect(broken.json().errors[0]).toEqual({ field: 'signature', message: 'Die Unterschrift ist kein gültiges PNG-Bild.' });
    expect(await ctx.db.selectFrom('application').select('id').execute()).toHaveLength(0);
    expect(await ctx.db.selectFrom('file').select('id').execute()).toHaveLength(0);
  });

  it('stores the signature with time and IP and turns it into an immutable signed mandate on acceptance', async () => {
    const submit = await tryer();
    const r = await submit(INK);
    expect(r.statusCode, r.body).toBe(201);
    const stored = await ctx.db.selectFrom('application').selectAll().executeTakeFirstOrThrow();
    expect(stored.signature_ip).toBe('203.0.113.1');
    expect(stored.signed_at).toBeInstanceOf(Date);
    const [app] = (await admin.get('/applications')).body;
    expect(app.signedAt).toBe(stored.signed_at!.toISOString());

    const acc = await admin.post(`/applications/${app.id}/accept`, {});
    expect(acc.status, JSON.stringify(acc.body)).toBe(200);
    expect(acc.body.mandateStatus).toBe('active');
    const mandate = await ctx.db.selectFrom('sepa_mandate').selectAll().executeTakeFirstOrThrow();
    const files = (await admin.get(`/files?memberId=${acc.body.memberId}`)).body as { id: string; name: string; mimeType: string }[];
    expect(files).toHaveLength(1);
    expect(files[0]).toMatchObject({ id: mandate.signature_file_id, mimeType: 'application/pdf', name: `SEPA-Mandat ${mandate.reference} (online unterschrieben).pdf` });
    const pdf = await ctx.app.inject({ method: 'GET', url: `/api/v1/files/${files[0]!.id}/content`, headers: { cookie } });
    expect(pdf.rawPayload.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.rawPayload.length).toBeGreaterThan(2000);
    const event = await ctx.db.selectFrom('audit_event').select(['action', 'entity_id']).where('action', '=', 'mandate.signed_online').executeTakeFirstOrThrow();
    expect(event.entity_id).toBe(acc.body.memberId);

    // Evidence stays as it was made: no new version, no rename, no deletion, no other file behind the mandate.
    expect((await admin.patch(`/files/${files[0]!.id}`, { name: 'anders.pdf' })).status).toBe(409);
    expect((await admin.del(`/files/${files[0]!.id}`)).status).toBe(409);
    await expect(ctx.db.updateTable('sepa_mandate').set({ signature_file_id: stored.signature_file_id }).where('id', '=', mandate.id).execute()).rejects.toThrow(/immutable/);
  });
});
