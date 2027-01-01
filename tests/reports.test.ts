import { readXlsx } from '../src/shared/xlsx.ts';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { client, reset, setupClub, testApp, userWithRole } from './helpers.ts';

const ctx = await testApp();
afterAll(() => ctx.close());

let admin: ReturnType<typeof client>;
let cookie: string;
beforeEach(async () => {
  await reset(ctx.db);
  cookie = (await setupClub(ctx.app)).cookie;
  admin = client(ctx.app, { cookie });
});

describe('census (Bestandserhebung)', () => {
  it('exports one XLSX row per member with distinct sports from all valid groups', async () => {
    const football = (await admin.post('/groups', { name: 'Fußball', shortCode: 'FB', kind: 'division', blsvSport: '9' })).body;
    const actors = (await admin.post('/groups', { name: 'Laienspiel', shortCode: 'LS', blsvSport: '9' })).body;
    const team = (await admin.post('/groups', { name: 'Team', shortCode: 'TM', kind: 'team', blsvSport: '12' })).body;
    expect(actors.blsvSport).toBe('9');
    const member = await admin.post('/members', { lastName: 'Müller & <Test>', firstName: '=Eva', gender: 'diverse', birthDate: '2000-02-29', joinDate: '2021-01-01', groupIds: [football.id, actors.id] });
    expect(member.status).toBe(201);
    expect((await admin.post('/group-memberships', { memberId: member.body.id, groupId: team.id, validFrom: '2027-01-01', validTo: '2027-01-01' })).status).toBe(201);
    await admin.post('/members', { lastName: 'Später', joinDate: '2027-01-02' });
    const file = await ctx.app.inject({ url: '/api/v1/reports/census/blsv.xlsx?year=2027', headers: { cookie } });
    expect(file.statusCode).toBe(200);
    expect(file.headers['content-disposition']).toContain('BLSV-2027.xlsx');
    expect(file.headers['cache-control']).toBe('no-store');
    expect(await readXlsx(Uint8Array.from(file.rawPayload).buffer)).toEqual([
      ['Titel', 'Name', 'Vorname', 'Namenszusatz', 'Geschlecht', 'Geburtsdatum', 'Spartenkennzeichen'],
      ['', 'Müller & <Test>', '=Eva', '', 'd', '29.02.2000', '12,9'],
    ]);
    const audit = await ctx.db.selectFrom('audit_event').select('diff').where('action', '=', 'member.export').executeTakeFirstOrThrow();
    expect(audit.diff).toMatchObject({ format: 'blsv.xlsx', year: 2027, rows: 1 });
    const prior = await ctx.app.inject({ url: '/api/v1/reports/census/blsv.xlsx?year=2026', headers: { cookie } });
    expect((await readXlsx(Uint8Array.from(prior.rawPayload).buffer))[1]![6]).toBe('9');
    const url = '/reports/census/blsv.xlsx?year=2027';
    const lead = client(ctx.app, { cookie: await userWithRole(ctx.app, cookie, 'Abteilungsleitung', [football.id]) });
    const adviser = client(ctx.app, { cookie: await userWithRole(ctx.app, cookie, 'Steuerberatung') });
    expect((await lead.get(url)).status).toBe(403);
    expect((await adviser.get(url)).status).toBe(403);
  });

  it('validates group codes and reports missing mandatory fields instead of exporting partial data', async () => {
    const group = (await admin.post('/groups', { name: 'Fußball', shortCode: 'FB' })).body;
    const path = `/groups/${group.id}`;
    expect((await admin.patch(path, { blsvSport: '3,9' })).status).toBe(400);
    expect((await admin.patch(path, { blsvSport: '9' })).body.blsvSport).toBe('9');
    expect((await admin.patch(path, { name: 'Fußball Jugend' })).body.blsvSport).toBe('9');
    expect((await admin.patch(path, { blsvSport: null })).body.blsvSport).toBeNull();
    const member = (await admin.post('/members', { lastName: 'Ohne', joinDate: '2020-01-01', groupIds: [group.id] })).body;
    const result = await admin.get('/reports/census/blsv.xlsx?year=2027');
    expect(result.status).toBe(422);
    expect(result.body.errors).toEqual([{ field: member.membershipNumber, message: 'Vorname, Geschlecht, Geburtsdatum, Gruppe mit Spartennummer am 1.1.2027' }]);
    // Anonymised: nothing left to add, so the person must not block the report for good.
    await ctx.db.updateTable('person').set({ anonymised_at: new Date() }).where('id', '=', member.personId).execute();
    expect((await admin.get('/reports/census/blsv.xlsx?year=2027')).status).toBe(200);
    expect((await admin.get('/reports/census/blsv.xlsx?year=abc')).status).toBe(400);
  });

  it('counts members on 1 January by age bracket and gender, per division, and only for club-wide readers', async () => {
    const tennis = (await admin.post('/groups', { name: 'Tennis', shortCode: 'TEN', kind: 'division' })).body.id;
    await admin.post('/members', { lastName: 'Jung', gender: 'female', birthDate: '2010-05-01', joinDate: '2020-01-01', groupIds: [tennis] });
    await admin.post('/members', { lastName: 'Alt', gender: 'male', birthDate: '1980-12-31', joinDate: '2019-03-01' });
    await admin.post('/members', { lastName: 'Ohne', joinDate: '2021-01-01' });
    await admin.post('/members', { lastName: 'Spaeter', gender: 'female', birthDate: '1990-01-01', joinDate: '2027-02-01' });
    const gone = (await admin.post('/members', { lastName: 'Weg', gender: 'male', birthDate: '1990-01-01', joinDate: '2015-01-01' })).body;
    await admin.post(`/members/${gone.id}/resign`, { noticeDate: '2026-01-01', exitDate: '2026-06-30' });

    const res = await admin.get('/reports/census?year=2027');
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const [all, div] = res.body.rows;
    expect(all).toMatchObject({ name: 'Verein gesamt', total: 3, noBirthDate: 1 });
    expect(all.counts['15–18'].female).toBe(1);
    expect(all.counts['41–60'].male).toBe(1);
    expect(div).toMatchObject({ name: 'Tennis', total: 1 });
    expect(div.counts['15–18'].female).toBe(1);

    const csv = await ctx.app.inject({ url: '/api/v1/reports/census.csv?year=2027', headers: { cookie } });
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.body.split('\r\n')[1]).toMatch(/^Verein gesamt;/);

    const lead = client(ctx.app, { cookie: await userWithRole(ctx.app, cookie, 'Abteilungsleitung', [tennis]) });
    expect((await lead.get('/reports/census?year=2027')).status).toBe(403);
  });
});

describe('honours (Ehrungen)', () => {
  it('applies the club age only to anniversaries and restores the original results when cleared', async () => {
    const path = '/reports/honours?year=2027&anniversaryYears=25';
    const other = await ctx.db.insertInto('organization').values({ name: 'Anderer Verein', anniversary_minimum_age: 18 }).returning('id').executeTakeFirstOrThrow();
    const member = (await admin.post('/members', { lastName: 'Silber', birthDate: '1988-06-15', joinDate: '1998-03-01' })).body;
    const missing = (await admin.post('/members', { lastName: 'Ohne', joinDate: '2002-03-01' })).body;
    await admin.post('/members', { lastName: 'Rund', birthDate: '1977-05-01', joinDate: '2010-03-01' });
    await admin.post('/members', { kind: 'organisation', companyName: 'Firma', joinDate: '2002-05-01' });
    await admin.post(`/members/${member.id}/honours`, { title: 'Nadel', awardedOn: '2027-01-05' });
    const history = (await admin.get(`/members/${member.id}`)).body.timeline;
    const before = (await admin.get(path)).body;
    expect(before.anniversaryMinimumAge).toBeNull();
    expect(before.anniversaries.map((h: { name: string }) => h.name)).toEqual(['Ohne', 'Firma']);
    expect(before.birthdays).toHaveLength(1);
    expect(before.awarded).toHaveLength(1);
    const setAge = (anniversaryMinimumAge: unknown) => admin.patch('/organization', { anniversaryMinimumAge });
    for (const value of [-1, 14.5, 121, '14']) expect((await setAge(value)).status).toBe(400);
    expect((await setAge(0)).body.anniversaryMinimumAge).toBe(0);
    expect((await setAge(14)).status).toBe(200);
    expect((await admin.get('/organization')).body.anniversaryMinimumAge).toBe(14);
    const after = (await admin.get(path)).body;
    expect(after).toMatchObject({
      anniversaryMinimumAge: 14, birthdays: before.birthdays, awarded: before.awarded,
      anniversaries: [{ memberId: member.id, years: 25, date: '2027-06-15' }],
    });
    expect(after.anniversaryWarnings).toHaveLength(2);
    expect(after.anniversaryWarnings).toEqual(expect.arrayContaining([
      expect.objectContaining({ memberId: missing.id, reason: expect.stringContaining('Geburtsdatum') }),
      expect.objectContaining({ name: 'Firma', reason: expect.stringContaining('Geburtsdatum') }),
    ]));
    const limited = client(ctx.app, { cookie: await userWithRole(ctx.app, cookie, 'Steuerberatung') });
    expect((await limited.get(path)).body).toMatchObject({ anniversaries: null, birthdays: null, anniversaryWarnings: [] });
    expect((await limited.patch('/organization', { anniversaryMinimumAge: null })).status).toBe(403);
    expect((await setAge(16)).status).toBe(200);
    expect((await admin.get(path)).body.anniversaries).toEqual([]);
    expect((await setAge(null)).status).toBe(200);
    expect((await admin.get(path)).body).toEqual(before);
    expect((await admin.get(`/members/${member.id}`)).body).toMatchObject({ joinDate: '1998-03-01', timeline: history });
    expect(await ctx.db.selectFrom('organization').select('anniversary_minimum_age').where('id', '=', other.id).executeTakeFirst()).toEqual({ anniversary_minimum_age: 18 });
  });

  it('checks the adjusted day inclusively and counts a new membership only from re-entry', async () => {
    await admin.patch('/organization', { anniversaryMinimumAge: 14 });
    for (const exitDate of ['2027-06-14', '2027-06-15', '2000-01-01']) {
      const m = (await admin.post('/members', { lastName: exitDate, birthDate: '1988-06-15', joinDate: '1998-03-01' })).body;
      expect((await admin.post(`/members/${m.id}/resign`, { noticeDate: '1999-01-01', exitDate })).status).toBe(200);
    }
    await admin.post('/members', { lastName: '2000-01-01', birthDate: '1988-06-15', joinDate: '2007-09-10' });
    for (const birthDate of ['2013-01-01', '2014-12-31']) {
      expect((await admin.post('/members', { lastName: 'Jung', birthDate, joinDate: '2017-01-01' })).status).toBe(201);
    }
    expect((await admin.get('/reports/honours?year=2027')).body.anniversaries).toMatchObject([
      { name: '2027-06-15', date: '2027-06-15', years: 25 },
      { name: '2000-01-01', date: '2027-09-10', years: 20 },
    ]);
  });

  it('combines anniversary years with the calendar year and filters only anniversaries', async () => {
    const members = [];
    for (const years of [10, 25, 50, 75]) {
      const { body } = await admin.post('/members', { lastName: `Jubiläum ${years}`, birthDate: '1977-05-01', joinDate: `${2027 - years}-05-01` });
      members.push(body);
    }
    await admin.post(`/members/${members[0].id}/honours`, { title: 'Ehrennadel', awardedOn: '2027-06-01' });
    const all = await admin.get('/reports/honours?year=2027');
    expect(all.body.anniversaries.map((h: { years: number }) => h.years)).toEqual([10, 25, 50, 75]);
    const filtered = await admin.get('/reports/honours?year=2027&anniversaryYears=75,25,50,25');
    expect(filtered.status).toBe(200);
    expect(filtered.body).toEqual({ ...all.body, anniversaries: all.body.anniversaries.slice(1) });
    expect((await admin.get('/reports/honours?year=2026&anniversaryYears=25,50,75')).body.anniversaries).toEqual([]);
    for (const invalid of ['15.5', '12', '105', '25,,75', '']) {
      expect((await admin.get(`/reports/honours?year=2027&anniversaryYears=${invalid}`)).status).toBe(400);
    }
    expect((await admin.get('/reports/honours?year=2027&anniversaryYears=25&anniversaryYears=50')).status).toBe(400);
  });

  it('combines birthday milestones with the independent anniversary selection', async () => {
    for (const age of [18, 30, 65, 99, 100, 103]) {
      await admin.post('/members', { lastName: `Alter ${age}`, birthDate: `${2027 - age}-06-01`, joinDate: '2017-01-01' });
    }
    const path = '/reports/honours?year=2027';
    const filtered = await admin.get(`${path}&birthdayAges=100,18,18&anniversaryYears=25`);
    expect(filtered.status).toBe(200);
    expect(filtered.body.birthdays.map((h: { years: number }) => h.years).sort((a: number, b: number) => a - b)).toEqual([18, 100, 103]);
    expect(filtered.body.anniversaries).toEqual([]);
    expect((await admin.get(`${path}&birthdayAges=65`)).body.anniversaries).toHaveLength(6);
    for (const invalid of ['19', '101', '', '18,,30', '18&birthdayAges=30']) {
      expect((await admin.get(`${path}&birthdayAges=${invalid}`)).status).toBe(400);
    }
  });

  it('lists membership anniversaries every 5 years from 10 and round birthdays, hiding birthdays without the right', async () => {
    await admin.post('/members', { lastName: 'Treu', birthDate: '1952-02-29', joinDate: '2002-05-01' });
    await admin.post('/members', { lastName: 'Neu', birthDate: '1990-06-01', joinDate: '2024-01-01' });
    const res = (await admin.get('/reports/honours?year=2027')).body;
    expect(res.anniversaries).toEqual([expect.objectContaining({ name: 'Treu', years: 25, date: '2027-05-01' })]);
    expect(res.birthdays).toEqual([expect.objectContaining({ name: 'Treu', years: 75, date: '2027-02-28' })]);
    const adviser = client(ctx.app, { cookie: await userWithRole(ctx.app, cookie, 'Steuerberatung', null) });
    const limited = (await adviser.get('/reports/honours?year=2027')).body;
    expect(limited.birthdays).toBeNull();
    expect(limited.anniversaries).toHaveLength(1);
    // Who leaves before the day is not honoured for it.
    const gone = (await admin.post('/members', { lastName: 'Weg', birthDate: '1967-08-01', joinDate: '2012-03-01' })).body;
    await admin.post(`/members/${gone.id}/resign`, { noticeDate: '2026-09-01', exitDate: '2026-12-31' });
    const after = (await admin.get('/reports/honours?year=2027')).body;
    expect([...after.anniversaries, ...after.birthdays].map((h: { name: string }) => h.name)).not.toContain('Weg');
  });
});

describe('member lists', () => {
  it('prints the filtered list as PDF and exports vCards without restricted fields', async () => {
    await admin.post('/members', { firstName: 'Vera', lastName: 'Karte', email: 'vera@example.org', phone: '030 123456', birthDate: '1980-04-02', street: 'Weg 1; Hinterhaus', postalCode: '10115', city: 'Berlin', joinDate: '2020-01-01' });
    const pdf = await ctx.app.inject({ url: '/api/v1/members/export.pdf', headers: { cookie } });
    expect(pdf.statusCode).toBe(200);
    expect(pdf.rawPayload.subarray(0, 5).toString()).toBe('%PDF-');
    const vcf = await ctx.app.inject({ url: '/api/v1/members/export.vcf', headers: { cookie } });
    expect(vcf.body).toContain('BEGIN:VCARD\r\nVERSION:4.0\r\nFN:Vera Karte');
    expect(vcf.body).toContain('ADR:;;Weg 1\\; Hinterhaus;Berlin;;10115;DE');
    expect(vcf.body).toContain('BDAY:19800402');
    const adviser = await userWithRole(ctx.app, cookie, 'Steuerberatung', null);
    const limited = await ctx.app.inject({ url: '/api/v1/members/export.vcf', headers: { cookie: adviser } });
    expect(limited.body).toContain('FN:Vera Karte');
    expect(limited.body).not.toContain('vera@example.org');
    expect(limited.body).not.toContain('BDAY');
    expect(limited.body).not.toContain('TEL');
  });

  it('records awarded honours and sends opted-in greetings once per year', async () => {
    const { runGreetings } = await import('../src/server/members/greetings.ts');
    const { orgToday } = await import('../src/server/members/query.ts');
    const org = (await ctx.db.selectFrom('organization').select('id').executeTakeFirstOrThrow()).id;
    const today = await orgToday(ctx.db, org);
    const year = Number(today.slice(0, 4));
    // Joined exactly 25 years ago today, born 30 years ago today.
    const m = (await admin.post('/members', { firstName: 'Greta', lastName: 'Glückwunsch', email: 'greta@example.org', birthDate: `${year - 30}${today.slice(4)}`, joinDate: `${year - 25}${today.slice(4)}` })).body.id;
    // Same dates, but unsubscribed (newsletter link): no greetings for her.
    await admin.post('/members', { firstName: 'Olga', lastName: 'Ohne', email: 'olga@example.org', birthDate: `${year - 30}${today.slice(4)}`, joinDate: `${year - 25}${today.slice(4)}` });
    const { emailHash } = await import('../src/server/mail/worker.ts');
    await ctx.db.insertInto('suppression').values({ organization_id: org, email_hash: emailHash('olga@example.org'), reason: 'unsubscribe', created_at: new Date() }).execute();
    expect(await runGreetings(ctx.db)).toBe(0);
    await admin.patch('/organization', { birthdayGreetings: 'round', anniversaryGreetings: true });
    expect(await runGreetings(ctx.db)).toBe(2);
    expect(await runGreetings(ctx.db)).toBe(0);
    const h = await admin.post(`/members/${m}/honours`, { title: 'Silberne Ehrennadel', awardedOn: `${year}-03-14`, decision: 'Vorstandsbeschluss vom 01.02.' });
    expect(h.status, JSON.stringify(h.body)).toBe(201);
    const report = (await admin.get(`/reports/honours?year=${year}`)).body;
    expect(report.awarded).toEqual([expect.objectContaining({ memberId: m, title: 'Silberne Ehrennadel' })]);
    expect((await admin.del(`/members/${m}/honours/${h.body.id}`)).status).toBe(204);
  });
});
