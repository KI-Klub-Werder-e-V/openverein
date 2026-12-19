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

const inMonths = (n: number) => {
  const d = new Date();
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
};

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

  it('zählt Mitglieder ohne Geschlechtsangabe als „ohne Angabe“', async () => {
    await member({ firstName: 'Anna', gender: 'female', joinDate: '2024-01-01' });
    await member({ firstName: 'Ohne', joinDate: '2024-01-01' }); // keine Angabe

    const d = (await admin.get('/reports/dashboard/membership')).body;
    expect(d.genders).toEqual({ female: 1, male: 0, diverse: 0, unknown: 1 });
    // Der Ring darf niemanden unterschlagen: die Summe ist die Menge, über der er steht.
    const sum = d.genders.female + d.genders.male + d.genders.diverse + d.genders.unknown;
    expect(sum).toBe(d.trend[d.trend.length - 1].active);
  });

  it('zählt Gekündigte überall mit, solange sie Mitglied sind', async () => {
    const div = await admin.post('/groups', { name: 'Fußball', shortCode: 'FB', kind: 'division', color: 'gruen' });
    await member({ firstName: 'Anna', gender: 'female', birthDate: '1980-01-01', joinDate: '2024-01-01', groupIds: [div.body.id] });
    const q = await member({ firstName: 'Kuendigt', gender: 'male', birthDate: '1990-01-01', joinDate: '2024-01-01', groupIds: [div.body.id] });
    expect((await admin.post(`/members/${q.id}/resign`, { noticeDate: inMonths(0), exitDate: inMonths(3) })).status).toBe(200);

    const d = (await admin.get('/reports/dashboard/membership')).body;
    expect(d.snapshot).toEqual({ active: 1, future: 0, applicants: 0, resigned: 1 });
    expect(d.trend[d.trend.length - 1].active).toBe(2);
    expect(d.genders).toEqual({ female: 1, male: 1, diverse: 0, unknown: 0 });
    expect(d.age.groups.reduce((n: number, g: { count: number }) => n + g.count, 0)).toBe(2);
    expect(d.divisions.find((x: { name: string }) => x.name === 'Fußball').count).toBe(2);
    expect(d.divisions.find((x: { groupId: string | null }) => x.groupId === null)).toBeUndefined();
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

  it('rechnet das Ergebnis im Wirtschaftsjahr, die Spenden im Kalenderjahr', async () => {
    expect((await admin.put('/ledger/datev-settings', { consultant: null, client: null, accountLength: 4, fiscalYearStartMonth: 4 })).status).toBe(200);

    const d = (await admin.get('/reports/dashboard/finance')).body;
    const now = new Date();
    // Das Ergebnis folgt dem Wirtschaftsjahr, wie Kassenbericht und EÜR.
    const startYear = now.getUTCMonth() + 1 < 4 ? now.getUTCFullYear() - 1 : now.getUTCFullYear();
    expect(d.euer.period).toBe(`${startYear}/${String((startYear + 1) % 100).padStart(2, '0')}`);
    // Spenden bleiben im Kalenderjahr: der Spender zieht im Veranlagungszeitraum ab, und eine Sammelbestätigung
    // gilt für ein Kalenderjahr (siehe routes/donations.ts).
    expect(d.donations.year).toBe(now.getUTCFullYear());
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

  it('zeigt ohne Geldrechte keine Geld-Kacheln', async () => {
    await member({ firstName: 'Ohnemail', joinDate: '2024-01-01' });
    // Trainer:in darf Mitglieder lesen, aber kein Geld: Kacheln zur Datenpflege ja, Mandat und Saldo nein.
    const trainer = client(ctx.app, { cookie: await userWithRole(ctx.app, adminCookie, 'Trainer:in') });
    expect((await trainer.get('/reports/dashboard/finance')).status).toBe(403);
    expect((await trainer.get('/reports/dashboard/membership')).status).toBe(200);
    const tiles = (await trainer.get('/reports/dashboard/todos')).body;
    expect(tiles.find((t: { key: string }) => t.key === 'no-email')).toBeDefined();
    expect(tiles.find((t: { key: string }) => t.key === 'no-mandate')).toBeUndefined();
    expect(tiles.find((t: { key: string }) => t.key === 'open-balance')).toBeUndefined();
  });

  it('zählt in den Kacheln nur, wer heute Mitglied ist', async () => {
    const here = await member({ firstName: 'Jetzt', joinDate: '2024-01-01' });
    const gone = await member({ firstName: 'Weg', joinDate: '2024-01-01' });
    for (const m of [here, gone]) expect((await admin.patch(`/members/${m.id}/payment-method`, { paymentMethod: 'direct_debit' })).status).toBe(200);
    expect((await admin.post(`/members/${gone.id}/resign`, { noticeDate: '2024-01-01', exitDate: `${monthsAgo(2)}-15` })).status).toBe(200);

    const tiles = (await admin.get('/reports/dashboard/todos')).body;
    // Der Ausgetretene braucht kein Mandat mehr: die Kachel muss dieselbe Menge zählen wie der Link, den sie öffnet.
    expect(tiles.find((t: { key: string }) => t.key === 'no-mandate').count).toBe(1);
  });
});
