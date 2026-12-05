import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { client, reset, setupClub, testApp, userWithRole } from './helpers.ts';

const ctx = await testApp();
afterAll(() => ctx.close());

let admin: ReturnType<typeof client>;
let adminCookie: string;
beforeEach(async () => {
  await reset(ctx.db);
  adminCookie = (await setupClub(ctx.app)).cookie;
  admin = client(ctx.app, { cookie: adminCookie });
});

const monthsAgo = (n: number) => {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - n);
  return d.toISOString().slice(0, 7);
};

async function member(body: Record<string, unknown>) {
  const res = await admin.post('/members', { lastName: 'Muster', firstName: 'Max', joinDate: '2024-01-01', ...body });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body;
}

describe('Dashboard: Mitgliederentwicklung und Struktur', () => {
  it('liefert Snapshot, 24-Monats-Trend, Alters-, Geschlechter- und Abteilungsstruktur', async () => {
    const div = await admin.post('/groups', { name: 'Fußball', shortCode: 'FB', kind: 'division', color: 'gruen' });
    expect(div.status).toBe(201);
    await member({ firstName: 'Anna', birthDate: '1980-01-01', gender: 'female', joinDate: '2024-01-01', groupIds: [div.body.id] });
    await member({ firstName: 'Ben', birthDate: '2015-06-01', gender: 'male', joinDate: '2025-06-01' });
    await member({ firstName: 'Cem', gender: 'diverse', joinDate: '2024-01-01' }); // kein Geburtsdatum
    await member({ firstName: 'Fritz', joinDate: '2099-01-01' }); // zukünftig
    const gone = await member({ firstName: 'Gone', joinDate: '2024-01-01' });
    const exitMonth = monthsAgo(2);
    await admin.post(`/members/${gone.id}/resign`, { noticeDate: '2024-01-01', exitDate: `${exitMonth}-15` });

    const res = await admin.get('/reports/dashboard/membership');
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const d = res.body;

    expect(d.snapshot).toEqual({ active: 3, future: 1, applicants: 0, resigned: 0 });
    expect(d.trend).toHaveLength(24);
    expect(d.trend[d.trend.length - 1].active).toBe(3); // A, Ben, Cem heute
    const exitPoint = d.trend.find((p: { month: string }) => p.month === exitMonth);
    expect(exitPoint.left).toBe(1);

    expect(d.age.noBirthDate).toBe(1); // Cem
    expect(d.age.averageYears).toBeGreaterThan(0);
    expect(d.genders).toEqual({ female: 1, male: 1, diverse: 1, unknown: 0 });

    const fb = d.divisions.find((x: { name: string }) => x.name === 'Fußball');
    expect(fb.count).toBe(1);
    expect(d.divisions.find((x: { groupId: string | null }) => x.groupId === null).count).toBe(2); // Ben, Cem
  });

  it('zählt im Scope einer Abteilungsleitung nur deren Abteilung', async () => {
    const div = await admin.post('/groups', { name: 'Turnen', shortCode: 'TU', kind: 'division', color: 'blau' });
    await member({ firstName: 'Intern', joinDate: '2024-01-01', groupIds: [div.body.id] });
    await member({ firstName: 'Fremd', joinDate: '2024-01-01' });
    const lead = client(ctx.app, { cookie: await userWithRole(ctx.app, adminCookie, 'Abteilungsleitung', [div.body.id]) });

    const res = await lead.get('/reports/dashboard/membership');
    expect(res.status).toBe(200);
    expect(res.body.snapshot.active).toBe(1);
  });
});

describe('Dashboard: Finanzen', () => {
  it('berechnet Beitrags-Soll p. a., Beitragspflicht und Zahlart; Außenstände/Spenden/EÜR vorhanden', async () => {
    const x = await member({ firstName: 'Monatlich', joinDate: '2024-01-01' });
    const y = await member({ firstName: 'Jaehrlich', joinDate: '2024-01-01' });
    await member({ firstName: 'Ohnebeitrag', joinDate: '2024-01-01' });
    const monthly = await admin.post('/fee-plans', { name: 'Monatlich', version: { validFrom: '2020-01-01', amountCents: 1000, intervalMonths: 1 } });
    const yearly = await admin.post('/fee-plans', { name: 'Jährlich', version: { validFrom: '2020-01-01', amountCents: 12000, intervalMonths: 12 } });
    expect((await admin.post(`/members/${x.id}/fee-assignments`, { feePlanId: monthly.body.id, validFrom: '2024-01-01' })).status).toBe(201);
    expect((await admin.post(`/members/${y.id}/fee-assignments`, { feePlanId: yearly.body.id, validFrom: '2024-01-01' })).status).toBe(201);

    const res = await admin.get('/reports/dashboard/finance');
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const d = res.body;
    expect(d.feeTargetCentsPerYear).toBe(24000); // 12×1000 + 12000
    expect(d.liability).toEqual({ liable: 2, free: 1 });
    expect(d.paymentMix.find((m: { method: string }) => m.method === 'none').count).toBe(3);
    // Admin hat alle Finanzrechte → Unterblöcke vorhanden (hier mit 0 bestückt).
    expect(d.receivables).toEqual({ openCents: 0, members: 0 });
    expect(d.donations.totalCents).toBe(0);
    expect(d.euer).toMatchObject({ incomeCents: 0, expenseCents: 0, resultCents: 0 });
  });

  it('verweigert den Finanzblock ohne Beitragsrecht', async () => {
    const trainer = client(ctx.app, { cookie: await userWithRole(ctx.app, adminCookie, 'Trainer:in') });
    expect((await trainer.get('/reports/dashboard/finance')).status).toBe(403);
  });
});

describe('Dashboard: Aufgaben-Kacheln', () => {
  it('liefert Kacheln mit Zähler und Filter-Link', async () => {
    await member({ firstName: 'Ohnemail', joinDate: '2024-01-01' });
    const res = await admin.get('/reports/dashboard/todos');
    expect(res.status).toBe(200);
    const noEmail = res.body.find((t: { key: string }) => t.key === 'no-email');
    expect(noEmail.count).toBeGreaterThanOrEqual(1);
    expect(noEmail.href).toBe('/mitglieder?email=missing');
    // Ohne offene Rechnungen keine Saldo-Kachel.
    expect(res.body.find((t: { key: string }) => t.key === 'open-balance')).toBeUndefined();
  });
});
