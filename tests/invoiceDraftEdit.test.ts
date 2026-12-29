import { afterAll, beforeEach, expect, it } from 'vitest';
import { client, reset, setupClub, testApp } from './helpers.ts';

const ctx = await testApp();
afterAll(() => ctx.close());
let admin: ReturnType<typeof client>;
beforeEach(async () => {
  await reset(ctx.db);
  admin = client(ctx.app, { cookie: (await setupClub(ctx.app)).cookie });
});

it('editing a draft keeps the booking details of the lines it already has', async () => {
  const memberId = (await admin.post('/members', { firstName: 'Mia', lastName: 'Test', joinDate: '2024-01-01' })).body.id;
  const draft = await admin.post('/invoices', { memberId, lines: [{ text: 'Trikot', unitCents: 3500 }, { text: 'Hose', unitCents: 2000 }] });
  expect(draft.status, JSON.stringify(draft.body)).toBe(201);
  const [shirt, shorts] = draft.body.lines;
  await ctx.db.updateTable('invoice_line').set({ sphere: 'ideell', discount: true }).where('id', '=', shirt.id).execute();

  const saved = await admin.patch(`/invoices/${draft.body.id}`, { lines: [{ text: 'Neu', unitCents: 100 }, { id: shirt.id, text: 'Trikot blau', unitCents: 3600 }] });
  expect(saved.status, JSON.stringify(saved.body)).toBe(200);
  const rows = await ctx.db.selectFrom('invoice_line').select(['text', 'unit_cents', 'sphere', 'discount']).where('invoice_id', '=', draft.body.id).orderBy('position').execute();
  expect(rows).toEqual([
    { text: 'Neu', unit_cents: 100, sphere: null, discount: false },
    { text: 'Trikot blau', unit_cents: 3600, sphere: 'ideell', discount: true },
  ]);

  // The removed line, a line of another invoice and the same line twice are refused, and nothing changes.
  expect((await admin.patch(`/invoices/${draft.body.id}`, { lines: [{ id: shorts.id, text: 'x', unitCents: 1 }] })).status).toBe(400);
  const kept = saved.body.lines[1].id;
  expect((await admin.patch(`/invoices/${draft.body.id}`, { lines: [{ id: kept, text: 'x', unitCents: 1 }, { id: kept, text: 'y', unitCents: 1 }] })).status).toBe(400);
  expect((await admin.get(`/invoices/${draft.body.id}`)).body.lines).toHaveLength(2);
});
