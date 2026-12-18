import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { sortedRows } from '../src/web/lib/tableSort.ts';
import { client, reset, setupClub, testApp, userWithRole } from './helpers.ts';

it('sorts German text naturally, keeps ties stable and blanks last in both directions', () => {
  const values = ['Zug', 'Ähre 10', '', 'Ähre 2', null, '  ', 'Öl'];
  expect(sortedRows(values, x => x, 'asc')).toEqual(['Ähre 2', 'Ähre 10', 'Öl', 'Zug', '', null, '  ']);
  expect(sortedRows(values, x => x, 'desc')).toEqual(['Zug', 'Öl', 'Ähre 10', 'Ähre 2', '', null, '  ']);
  expect(values[0]).toBe('Zug');
  expect(sortedRows([10, -400, null, 2, 0], n => n, 'desc')).toEqual([10, 2, 0, -400, null]);
  expect(sortedRows(['2025-01-02', '2024-12-31'], d => d, 'asc')).toEqual(['2024-12-31', '2025-01-02']);
});

const ctx = await testApp();
afterAll(() => ctx.close());

describe('sorted API pages', () => {
  let admin: ReturnType<typeof client>;
  let cookie: string;
  beforeEach(async () => {
    await reset(ctx.db);
    cookie = (await setupClub(ctx.app)).cookie;
    admin = client(ctx.app, { cookie });
  });

  it('orders filtered members before paging, including numeric custom fields and nulls', async () => {
    const field = (await admin.post('/custom-fields', { key: 'punkte', label: 'Punkte', type: 'number' })).body.id;
    for (const [lastName, points] of [['Ähre', 10], ['Zelt', 2], ['Mitte', null]] as const) {
      const row = await admin.post('/members', { lastName, firstName: 'Testperson', joinDate: '2021-01-01', custom: points ? { [field]: points } : {} });
      expect(row.status, JSON.stringify(row.body)).toBe(201);
    }
    const query = '/members?q=Testperson&limit=1&sort=name&direction=desc';
    const first = await admin.get(query);
    expect(first.body.items[0].lastName).toBe('Zelt');
    const next = await admin.get(query + '&cursor=' + first.body.nextCursor);
    expect(next.body.items[0].lastName).toBe('Mitte');
    expect(next.body.total).toBe(3);
    const custom = await admin.get('/members?sort=custom:' + field);
    expect(custom.body.items.map((m: { lastName: string }) => m.lastName)).toEqual(['Zelt', 'Ähre', 'Mitte']);
    for (const sort of ['nr', 'groups', 'status', 'fee', 'payment', 'open', 'join', 'exit', 'birth', 'postal', 'city', 'phone', 'street', 'email', 'country']) {
      const res = await admin.get('/members?sort=' + sort);
      expect(res.status, sort + JSON.stringify(res.body)).toBe(200);
    }
    const ascending = await admin.get('/members?sort=name');
    expect(ascending.body.items[0].lastName).toBe('Ähre');
    expect((await admin.get('/members?sort=iban')).status).toBe(400);
    expect((await admin.get('/members?direction=sideways')).status).toBe(400);
    const adviser = client(ctx.app, { cookie: await userWithRole(ctx.app, cookie, 'Steuerberatung') });
    expect((await adviser.get('/members?sort=birth')).status).toBe(403);
  });

  it('orders invoice cents before the limit without changing aggregates', async () => {
    await admin.patch('/organization', { street: 'Platz 1', postalCode: '12345', city: 'Musterstadt' });
    const memberId = (await admin.post('/members', { lastName: 'Ähre', firstName: 'Ada', joinDate: '2020-01-01' })).body.id;
    for (const unitCents of [90, 1000, 250]) {
      const res = await admin.post('/invoices', { memberId, lines: [{ text: 'Beitrag', unitCents }] });
      expect(res.status, JSON.stringify(res.body)).toBe(201);
      const issued = await admin.post(`/invoices/${res.body.id}/issue`, {});
      expect(issued.status, JSON.stringify(issued.body)).toBe(200);
    }
    const empty = await admin.post('/members', { lastName: 'Leer', joinDate: '2021-01-01' });
    const paid = await admin.post('/members', { lastName: 'Bezahlt', joinDate: '2021-01-01' });
    const invoice = await admin.post('/invoices', { memberId: paid.body.id, lines: [{ text: 'Beitrag', unitCents: 500 }] });
    expect((await admin.post(`/invoices/${invoice.body.id}/issue`, {})).status).toBe(200);
    const payment = await admin.post(`/invoices/${invoice.body.id}/payments`, { amountCents: 500, bookedOn: new Date().toISOString().slice(0, 10), method: 'transfer' });
    expect(payment.status, JSON.stringify(payment.body)).toBe(201);
    for (const [direction, expected] of [['asc', [paid.body.id, memberId, empty.body.id]], ['desc', [memberId, paid.body.id, empty.body.id]]] as const) {
      const byOpen = await admin.get('/members?limit=1&sort=open&direction=' + direction);
      expect(byOpen.body.items[0]).toMatchObject({ id: expected[0], openCents: direction === 'asc' ? 0 : 1340 });
      expect(byOpen.body.openTotalCents).toBe(1340);
      const all = await admin.get('/members?sort=open&direction=' + direction);
      expect(all.body.items.map((row: { id: string }) => row.id)).toEqual(expected);
    }
    const query = '/invoices?status=open&limit=1&sort=amount&direction=desc';
    const first = (await admin.get(query)).body;
    expect(first.items[0].totalCents).toBe(1000);
    const next = (await admin.get(query + '&cursor=' + first.nextCursor)).body;
    expect(next.items[0].totalCents).toBe(250);
    expect(next.sums).toEqual(first.sums);
    for (const sort of ['recipient', 'kind', 'status', 'number', 'open', 'due']) {
      const res = await admin.get('/invoices?sort=' + sort);
      expect(res.status, sort + JSON.stringify(res.body)).toBe(200);
    }
  });

  it('pages the filtered audit log deterministically for tied sort keys', async () => {
    for (const lastName of ['Alt', 'Neu', 'Jung']) await admin.post('/members', { lastName, joinDate: '2020-01-01' });
    for (const sort of ['at', 'actor', 'action']) {
      const query = '/audit-events?action=member&sort=' + sort;
      const all = (await admin.get(query)).body.items;
      expect(all.length).toBeGreaterThan(2);
      const first = (await admin.get(query + '&limit=2')).body;
      const next = (await admin.get(query + '&cursor=' + first.nextCursor)).body;
      expect([...first.items, ...next.items]).toEqual(all);
    }
  });
});
