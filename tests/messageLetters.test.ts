import PDFKit from 'pdfkit';
import { PDFDocument } from 'pdf-lib';
import { afterAll, expect, it, vi } from 'vitest';
import { client, setupClub, testApp, userWithRole } from './helpers.ts';

const ctx = await testApp();
afterAll(() => ctx.close());

it('prints the selected members without requiring email, rechecks access and adds no empty pages', async () => {
  const { cookie } = await setupClub(ctx.app);
  const admin = client(ctx.app, { cookie });
  const address = { street: 'Am See 1', postalCode: '14542', city: 'Werder' };
  const group = (await admin.post('/groups', { name: 'Chor', shortCode: 'CHR' })).body.id;
  const add = async (lastName: string, extra: Record<string, unknown>) => {
    const res = await admin.post('/members', { firstName: 'Eva', lastName, joinDate: '2024-01-01', ...extra });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body.id as string;
  };
  const first = await add('Brief', { ...address, groupIds: [group] });
  const other = await add('Post', { ...address, email: 'post@example.org' });
  await add('Fehlt', {});
  await add('Nein', { ...address, preferredChannel: 'none' });
  const list = '/messages/letter-recipients';
  const all = { filter: { mode: 'all' } };
  const selection = (await admin.post(list, all)).body;
  expect(selection.recipients).toMatchObject([{ memberId: first }, { memberId: other }]);
  expect(selection.excluded).toMatchObject([{ reason: 'möchte keine Post' }, { reason: 'Anschrift unvollständig' }]);
  const mailSelection = (await admin.post('/messages/recipients', all)).body;
  expect(mailSelection.withoutEmail).toEqual(expect.arrayContaining([
    expect.objectContaining({ memberId: first, letterProblem: null }),
    expect.objectContaining({ letterProblem: 'möchte keine Post' }),
    expect.objectContaining({ letterProblem: 'Anschrift unvollständig' }),
  ]));
  expect(mailSelection.withoutEmail).toHaveLength(3);
  const path = '/messages/letters.pdf';
  const draft = { subject: 'An {{name}}', body: 'Hallo {{vorname}}', bodyHtml: '<p>Hallo <strong>{{vorname}}</strong></p>' };
  const print = (memberIds: string[], text = draft) => ctx.app.inject({ method: 'POST', url: '/api/v1' + path, headers: { cookie }, payload: { ...text, memberIds } });
  expect((await print([first])).statusCode).toBe(400);
  expect((await admin.patch('/organization', address)).status).toBe(200);
  expect((await admin.post(path, { ...draft, memberIds: [first, other], onlyWithoutEmail: true })).status).toBe(400);
  const single = await print([first]);
  expect(single.statusCode, single.statusCode === 200 ? '' : single.body).toBe(200);
  expect(single.headers['cache-control']).toContain('no-store');
  expect((await PDFDocument.load(single.rawPayload)).getPageCount()).toBe(1);
  const text = vi.spyOn(PDFKit.prototype, 'text');
  const batch = await print([first, other, first]);
  const printed = text.mock.calls.map(([value]) => value);
  text.mockRestore();
  expect(printed).toEqual(expect.arrayContaining(['An Eva Brief', 'An Eva Post', 'Hallo Eva', 'Eva Brief\nAm See 1\n14542 Werder', 'Werder']));
  expect((await PDFDocument.load(batch.rawPayload)).getPageCount()).toBe(2);
  const long = await print([other], { ...draft, bodyHtml: '<p>Zeile</p>'.repeat(80) });
  expect((await PDFDocument.load(long.rawPayload)).getPageCount()).toBeGreaterThan(1);
  expect((await admin.get('/messages')).body).toEqual([]);

  const sent = await admin.post('/messages', { ...draft, ...all });
  expect(sent.status).toBe(201);
  expect(sent.body.letterCount).toBe(1);
  const detail = `/messages/${sent.body.id}`;
  await add('Später', address);
  expect((await admin.get(detail)).body.letters).toEqual({ memberIds: [first], reconstructed: false });
  // Simulate a message sent before the postal selection was recorded.
  await ctx.db.updateTable('message').set({ recipient_filter: JSON.stringify(all.filter) }).where('id', '=', sent.body.id).execute();
  expect((await admin.get(detail)).body.letters).toEqual({ memberIds: [first], reconstructed: true });

  const keys = Object.keys((await admin.get('/roles')).body[0].permissions);
  const permissions = { ...Object.fromEntries(keys.map((key) => [key, 'none'])), members: 'read', communication: 'write' };
  expect((await admin.post('/roles', { name: 'Briefdienst', permissions })).status).toBe(201);
  expect((await admin.post('/roles', { name: 'Poststelle', permissions, restrictedFields: ['email'] })).status).toBe(201);
  const hidden = client(ctx.app, { cookie: await userWithRole(ctx.app, cookie, 'Poststelle') });
  expect((await hidden.post(path, { ...draft, memberIds: [first], onlyWithoutEmail: true })).status).toBe(403);
  expect((await hidden.get(detail)).body.letters).toBeNull();
  const conditional = { subject: 'Brief', body: '{{#wenn portal}}Online{{#sonst}}Papier{{/wenn}}', memberIds: [first, other] };
  const output = vi.spyOn(PDFKit.prototype, 'text');
  try {
    expect((await admin.post(path, conditional)).status).toBe(200);
    expect(output.mock.calls.map(([value]) => value)).toEqual(expect.arrayContaining(['Online', 'Papier']));
    output.mockClear();
    expect((await hidden.post(path, conditional)).status).toBe(200);
    const values = output.mock.calls.map(([value]) => value);
    expect(values.filter(v => v === 'Papier')).toHaveLength(2);
    expect(values).not.toContain('Online');
  } finally {
    output.mockRestore();
  }
  const events = await ctx.db.selectFrom('audit_event').select('diff').where('action', '=', 'message.letters').execute();
  expect(events).toContainEqual({ diff: { count: [null, 2] } });
  const scoped = client(ctx.app, { cookie: await userWithRole(ctx.app, cookie, 'Briefdienst', [group]) });
  expect((await scoped.get(detail)).status).toBe(404);
  expect((await scoped.post(list, all)).body.recipients).toMatchObject([{ memberId: first }]);
  expect((await scoped.post(path, { ...draft, memberIds: [first, other] })).status).toBe(400);
  expect((await admin.post(path, { ...draft, memberIds: [selection.excluded[0].memberId] })).status).toBe(400);
});
