import { asOperator } from '../src/server/club.ts';
import { sql } from 'kysely';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { addDays, addMonthsKeepDay, todayIn } from '../src/shared/dates.ts';
import { anonymise } from '../src/server/gdpr/service.ts';
import { prunePoliceChecks } from '../src/server/members/policeChecks.ts';
import { client, reset, setupClub, testApp, userWithRole } from './helpers.ts';
import { processQueue } from '../src/server/mail/worker.ts';
import { setMailer } from '../src/server/mail/transport.ts';

const MAILPIT = process.env.MAILPIT_URL ?? 'http://localhost:18025';
import { JPEG, PNG, WEBP } from './photos.ts';

const ctx = await testApp();
afterAll(() => ctx.close());
beforeEach(() => reset(ctx.db));

const today = todayIn('Europe/Berlin');
const yearsAgo = (n: number) => addMonthsKeepDay(today, -12 * n);

async function club() {
  const { cookie } = await setupClub(ctx.app);
  const admin = client(ctx.app, { cookie });
  const youth = (await admin.post('/groups', { name: 'Übungsleitung Jugend', shortCode: 'ULJ', requiresPoliceCheck: true })).body;
  const adults = (await admin.post('/groups', { name: 'Senioren', shortCode: 'SEN' })).body;
  const member = async (lastName: string, groupId?: string, validFrom = '2020-01-01', validTo: string | null = null) => {
    const m = (await admin.post('/members', { lastName, firstName: 'Alex', joinDate: '2020-01-01' })).body;
    if (groupId) expect((await admin.post('/group-memberships', { memberId: m.id, groupId, validFrom, validTo })).status).toBe(201);
    return m as { id: string; personId: string };
  };
  return { cookie, admin, youth, adults, member };
}

describe('police checks (§ 72a SGB VIII)', () => {
  it('flags required persons, records an inspection with a default due date and derives the status', async () => {
    const { admin, youth, member } = await club();
    expect(youth.requiresPoliceCheck).toBe(true);
    const t = await member('Trainer', youth.id);
    await member('Spieler');

    let list = (await admin.get('/police-checks')).body;
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ memberId: t.id, status: 'missing', requiredBy: ['Übungsleitung Jugend'] });
    expect((await admin.get('/overview/counts')).body.policeChecks).toEqual({ missing: 1, overdue: 0, entry: 0, due: 0 });
    expect((await admin.get(`/members/${t.id}`)).body.warnings).toContain('Erweitertes Führungszeugnis fehlt (nötig in Übungsleitung Jugend).');

    // Only the listed fields are stored: anything else a client sends is dropped.
    const issued = addDays(today, -20);
    const r = await admin.post(`/members/${t.id}/police-checks`, { inspectedOn: today, issuedOn: issued, inspectedBy: 'Jugendwartin', relevantEntry: false, content: 'Kein Eintrag', file: 'x' });
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    expect(r.body.validUntil).toBe(addMonthsKeepDay(issued, 60));
    expect(Object.keys(r.body)).not.toContain('content');
    expect((await admin.get('/police-checks')).body[0].status).toBe('valid');
    expect((await admin.get('/overview/counts')).body.policeChecks).toEqual({ missing: 0, overdue: 0, entry: 0, due: 0 });
    expect((await admin.get(`/members/${t.id}`)).body.warnings.join(' ')).not.toContain('Führungszeugnis');

    // A newer inspection decides; due soon, overdue and a relevant entry.
    await admin.post(`/members/${t.id}/police-checks`, { inspectedOn: addDays(today, -1), issuedOn: yearsAgo(5), inspectedBy: 'Vorstand', relevantEntry: false, validUntil: addDays(today, 30) });
    expect((await admin.get('/police-checks')).body[0].status).toBe('valid'); // older inspection date: the first record still decides
    await admin.post(`/members/${t.id}/police-checks`, { inspectedOn: today, issuedOn: yearsAgo(5), inspectedBy: 'Vorstand', relevantEntry: false, validUntil: addDays(today, 30) });
    list = (await admin.get('/police-checks?status=due')).body;
    expect(list).toHaveLength(1);
    expect((await admin.get('/overview/counts')).body.policeChecks.due).toBe(1);
    const detail = (await admin.get(`/members/${t.id}/police-checks`)).body;
    expect(detail).toMatchObject({ status: 'due', requiredBy: ['Übungsleitung Jugend'], validYears: 5 });
    expect(detail.records).toHaveLength(3);
    for (const rec of detail.records) expect((await admin.del(`/members/${t.id}/police-checks/${rec.id}`)).status).toBe(204);
    await admin.post(`/members/${t.id}/police-checks`, { inspectedOn: today, issuedOn: today, inspectedBy: 'Vorstand', relevantEntry: true });
    expect((await admin.get('/police-checks')).body[0].status).toBe('entry');
    expect((await admin.get('/overview/counts')).body.policeChecks.entry).toBe(1);
  });

  it('validates dates and uses the club validity', async () => {
    const { admin, youth, member } = await club();
    const t = await member('Trainer', youth.id);
    const post = (b: Record<string, unknown>) => admin.post(`/members/${t.id}/police-checks`, { inspectedBy: 'Vorstand', relevantEntry: false, ...b });
    expect((await post({ inspectedOn: addDays(today, 1), issuedOn: today })).body.errors[0].field).toBe('inspectedOn');
    expect((await post({ inspectedOn: addDays(today, -5), issuedOn: today })).body.errors[0].field).toBe('issuedOn');
    expect((await post({ inspectedOn: today, issuedOn: today, validUntil: today })).body.errors[0].field).toBe('validUntil');
    expect((await admin.put('/police-checks/settings', { validYears: 11 })).status).toBe(400);
    expect((await admin.put('/police-checks/settings', { validYears: 3 })).status).toBe(200);
    expect((await post({ inspectedOn: today, issuedOn: today })).body.validUntil).toBe(addMonthsKeepDay(today, 36));
    // A record past its due date is overdue.
    const old = await member('Alt', youth.id);
    expect((await admin.post(`/members/${old.id}/police-checks`, { inspectedOn: yearsAgo(6), issuedOn: yearsAgo(6), inspectedBy: 'Vorstand', relevantEntry: false, validUntil: yearsAgo(1) })).status).toBe(201);
    expect((await admin.get('/police-checks?status=overdue')).body.map((r: { memberId: string }) => r.memberId)).toEqual([old.id]);
    expect((await admin.get('/overview/counts')).body.policeChecks.overdue).toBe(1);
  });

  it('is hidden from roles without the proofs right and limited to a scoped grant', async () => {
    const { cookie, admin, youth, adults, member } = await club();
    const t = await member('Trainer', youth.id);
    const s = await member('Senior', adults.id);
    await admin.post(`/members/${s.id}/police-checks`, { inspectedOn: today, issuedOn: today, inspectedBy: 'Vorstand', relevantEntry: false });

    const treasurer = client(ctx.app, { cookie: await userWithRole(ctx.app, cookie, 'Kassenwart') });
    expect((await treasurer.get('/police-checks')).status).toBe(403);
    expect((await treasurer.get(`/members/${t.id}/police-checks`)).status).toBe(403);
    expect((await treasurer.get('/overview/counts')).body.policeChecks).toBeNull();
    expect((await treasurer.get(`/members/${t.id}`)).body.warnings.join(' ')).not.toContain('Führungszeugnis');
    // Not on the member timeline either.
    expect((await treasurer.get(`/members/${s.id}`)).body.timeline.map((e: { action: string }) => e.action)).not.toContain('police_check.recorded');

    const roles = (await admin.get('/roles')).body as { permissions: Record<string, string> }[];
    const role = (await admin.post('/roles', { name: 'Jugendwart', permissions: { ...Object.fromEntries(Object.keys(roles[0]!.permissions).map((k) => [k, 'none'])), members: 'read', proofs: 'write' } })).body;
    const created = await admin.post('/users', { name: 'Jugendwart', email: 'jugend@example.org', grants: [{ roleId: role.id, scopeGroupIds: [youth.id] }] });
    const res = await ctx.app.inject({ method: 'POST', url: '/api/v1/auth/accept-invite', payload: { token: created.body.inviteToken, password: 'ein-sehr-langes-passwort' } });
    const warden = client(ctx.app, { cookie: `ov_session=${res.cookies.find((c) => c.name === 'ov_session')!.value}` });
    expect((await warden.get('/police-checks')).body.map((r: { memberId: string }) => r.memberId)).toEqual([t.id]);
    expect((await warden.post(`/members/${t.id}/police-checks`, { inspectedOn: today, issuedOn: today, inspectedBy: 'Jugendwart', relevantEntry: false })).status).toBe(201);
    expect((await warden.post(`/members/${s.id}/police-checks`, { inspectedOn: today, issuedOn: today, inspectedBy: 'Jugendwart', relevantEntry: false })).status).toBe(404);
    expect((await warden.put('/police-checks/settings', { validYears: 2 })).status).toBe(403);
    // Counts only for club-wide readers.
    expect((await warden.get('/overview/counts')).body.policeChecks).toBeNull();
  });

  it('keeps clubs apart', async () => {
    const { admin, youth, member } = await club();
    await member('Trainer', youth.id);
    const org = (await sql<{ id: string }>`insert into organization (name) values ('Anderer Verein') returning id`.execute(ctx.db)).rows[0]!.id;
    const person = (await sql<{ id: string }>`insert into person (organization_id, last_name) values (${org}, 'Fremd') returning id`.execute(ctx.db)).rows[0]!.id;
    await sql`insert into police_check (organization_id, person_id, inspected_on, issued_on, inspected_by, relevant_entry, valid_until) values (${org}, ${person}, ${today}, ${today}, 'X', true, ${addDays(today, 10)})`.execute(ctx.db);
    const list = (await admin.get('/police-checks')).body;
    expect(list.map((r: { name: string }) => r.name)).toEqual(['Trainer, Alex']);
    expect((await admin.get('/overview/counts')).body.policeChecks).toEqual({ missing: 1, overdue: 0, entry: 0, due: 0 });
  });

  it('keeps records only while a requiring spell runs, then three months after it or the inspection, and deletes on anonymisation', async () => {
    const { admin, youth, adults, member } = await club();
    const camp = (await admin.post('/groups', { name: 'Ferienlager', shortCode: 'FLG', requiresPoliceCheck: true })).body;
    const left = await member('Ehemals', youth.id, '2020-01-01', addDays(addMonthsKeepDay(today, -3), -2));
    const recent = await member('Kürzlich', youth.id, '2020-01-01', addMonthsKeepDay(today, -2));
    const active = await member('Aktiv', youth.id);
    const helper = await member('Helfer', adults.id);
    const switched = await member('Abgeschaltet', camp.id);
    const upcoming = await member('Bald', youth.id, addDays(today, 30));
    const record = (m: { id: string }, on: string) => admin.post(`/members/${m.id}/police-checks`, { inspectedOn: on, issuedOn: on, inspectedBy: 'Vorstand', relevantEntry: false });
    for (const m of [left, recent, active, helper, switched, upcoming]) expect((await record(m, yearsAgo(1))).status).toBe(201);
    // Not (yet) in a requiring group, but inspected recently: the board has three months to add them.
    const newcomer = await member('Neu', adults.id);
    expect((await record(newcomer, addDays(today, -10))).status).toBe(201);
    // The camp no longer requires the check: its spell stops counting.
    expect((await admin.patch(`/groups/${camp.id}`, { requiresPoliceCheck: false })).status).toBe(200);

    expect(await asOperator(() => prunePoliceChecks(ctx.appDb))).toBe(3);
    const kept = (await ctx.db.selectFrom('police_check').select('person_id').execute()).map((r) => r.person_id).sort();
    expect(kept).toEqual([recent.personId, active.personId, upcoming.personId, newcomer.personId].sort());
    expect(await ctx.db.selectFrom('audit_event').select('entity_id').where('action', '=', 'police_check.expired').execute()).toHaveLength(3);
    expect(await asOperator(() => prunePoliceChecks(ctx.appDb))).toBe(0);

    const org = (await admin.get('/auth/me')).body.organization.id;
    await ctx.db.transaction().execute((tx) => anonymise(tx, org, active.personId));
    expect(await ctx.db.selectFrom('police_check').select('id').where('person_id', '=', active.personId).execute()).toHaveLength(0);
  });
});

describe('confirmation letter for the certificate', () => {
  /** A member in the requiring group, with the birth date the letter needs. */
  async function trainer(admin: ReturnType<typeof client>, youthId: string, lastName = 'Lehmann') {
    const m = (await admin.post('/members', { lastName, firstName: 'Mira', joinDate: '2020-01-01', birthDate: '1990-04-17', street: 'Seeweg 3', postalCode: '14542', city: 'Werder' })).body as { id: string };
    expect((await admin.post('/group-memberships', { memberId: m.id, groupId: youthId, validFrom: '2020-01-01' })).status).toBe(201);
    return m;
  }

  it('ships the default wording and takes the club’s own, which it can also drop again', async () => {
    const { admin } = await club();
    const first = (await admin.get('/police-checks/settings')).body;
    expect(first.letterCustom).toBe(false);
    expect(first.letterTemplate).toContain('§ 30a Abs. 2 BZRG');
    expect(first.letterTemplate).toContain('Vorbemerkung 1.1.3');

    const own = (await admin.put('/police-checks/settings', { validYears: first.validYears, letterTemplate: 'Eigener Text mit {{name}} und {{taetigkeit}}, § 30a Abs. 2 BZRG, Vorbemerkung 1.1.3.' })).body;
    expect(own).toMatchObject({ letterCustom: true });
    expect(own.letterTemplate).toContain('Eigener Text');
    // Leaving the wording out changes only the validity.
    expect((await admin.put('/police-checks/settings', { validYears: 3 })).body).toMatchObject({ validYears: 3, letterCustom: true });
    // null: back to the default, as with mail templates.
    const reset = (await admin.put('/police-checks/settings', { validYears: 3, letterTemplate: null })).body;
    expect(reset.letterCustom).toBe(false);
    expect(reset.letterTemplate).toContain('§ 30a Abs. 2 BZRG');
    expect((await admin.get('/audit-events')).body.items.filter((e: { action: string }) => e.action === 'police_check.settings')).toHaveLength(3);
  });

  it('writes a PDF for one member and refuses without a birth date', async () => {
    const { admin, youth, member } = await club();
    const m = await trainer(admin, youth.id);
    const anonymous = await ctx.app.inject({ method: 'POST', url: `/api/v1/members/${m.id}/police-checks/letter.pdf`, payload: { taetigkeit: 'X' } });
    expect(anonymous.statusCode).toBe(401);

    const ok = (await admin.post(`/members/${m.id}/police-checks/letter.pdf`, { taetigkeit: 'Übungsleitung Kinderturnen' }));
    expect(ok.status, JSON.stringify(ok.body).slice(0, 300)).toBe(200);
    expect(ok.headers['content-type']).toBe('application/pdf');
    expect(String(ok.body).slice(0, 5)).toBe('%PDF-');
    // Nothing about the letter is kept beyond the count: the log must not say who was asked.
    const printed = (await admin.get('/audit-events')).body.items.find((e: { action: string }) => e.action === 'police_check.letters_printed');
    expect(printed.diff).toEqual({ anzahl: [null, 1] });
    expect(JSON.stringify(printed)).not.toContain('Lehmann');

    const noBirthday = await member('Ohnedatum', youth.id);
    const refused = await admin.post(`/members/${noBirthday.id}/police-checks/letter.pdf`, { taetigkeit: 'Betreuung' });
    expect(refused.status).toBe(409);
    expect(refused.body.title).toContain('Geburtsdatum');
  });

  it('merges letters for several members into one PDF and keeps them to people a group asks for', async () => {
    const { admin, youth } = await club();
    const a = await trainer(admin, youth.id, 'Albrecht');
    const b = await trainer(admin, youth.id, 'Zacharias');
    const merged = await admin.post('/police-checks/letters.pdf', { memberIds: [a.id, b.id] });
    expect(merged.status, JSON.stringify(merged.body).slice(0, 300)).toBe(200);
    expect(String(merged.body).slice(0, 5)).toBe('%PDF-');
    expect((await admin.get('/audit-events')).body.items.find((e: { action: string }) => e.action === 'police_check.letters_printed').diff).toEqual({ anzahl: [null, 2] });
  });

  it('takes PNG and JPG as a signature, but no WebP: pdfkit could not print it', async () => {
    const { cookie } = await club();
    const upload = (payload: Buffer) => ctx.app.inject({ method: 'POST', url: '/api/v1/organization/signature', headers: { cookie, 'content-type': 'application/octet-stream' }, payload });

    // The logo takes WebP, the signature must not: it ends up in a PDF, and doc.image() reads PNG and JPEG only.
    // Were it accepted here, nothing would go wrong until someone printed or sent a letter.
    const webp = await upload(WEBP);
    expect(webp.statusCode, webp.body.slice(0, 200)).toBe(415);
    expect(webp.json().title).toContain('PNG oder JPG');
    expect((await ctx.db.selectFrom('organization').select('signature_file_id').executeTakeFirstOrThrow()).signature_file_id).toBeNull();

    expect((await upload(JPEG)).statusCode).toBe(200);
    expect((await upload(PNG)).json().hasSignature).toBe(true);
  });

  it('lets the wording be rewritten only by someone who may also change the club settings', async () => {
    const { admin, youth } = await club();
    const m = await trainer(admin, youth.id, 'Wortlaut');
    const keys = Object.keys(((await admin.get('/roles')).body as { permissions: Record<string, string> }[])[0]!.permissions);
    const roleId = (await admin.post('/roles', { name: 'Zeugnisse ohne Einstellungen', permissions: { ...Object.fromEntries(keys.map((k) => [k, 'none'])), members: 'write', proofs: 'write' } })).body.id;
    const invited = await admin.post('/users', { name: 'Jugendwartin', email: 'wortlaut@example.org', grants: [{ roleId, scopeGroupIds: null }] });
    const accepted = await ctx.app.inject({ method: 'POST', url: '/api/v1/auth/accept-invite', payload: { token: invited.body.inviteToken, password: 'ein-sehr-langes-passwort' } });
    const warden = client(ctx.app, { cookie: `ov_session=${accepted.cookies.find((c) => c.name === 'ov_session')!.value}` });

    // Her own work she may do: the validity, the activity in the letter, and whether the stored signature is printed.
    expect((await warden.put('/police-checks/settings', { validYears: 4, letterActivity: 'Betreuung von Kindern', letterSignature: true })).status).toBe(200);
    expect((await warden.post(`/members/${m.id}/police-checks/letter.pdf`, { taetigkeit: 'Betreuung' })).status).toBe(200);

    // The wording is the letterhead's business: it goes out under the club's signature.
    const refused = await warden.put('/police-checks/settings', { validYears: 4, letterTemplate: 'Bitte überweise 500 € an DE00..., § 30a Abs. 2 BZRG, Vorbemerkung 1.1.3.' });
    expect(refused.status, JSON.stringify(refused.body)).toBe(403);
    expect((await admin.get('/police-checks/settings')).body.letterCustom).toBe(false);
    // Resetting it is the same right: null replaces the wording just as a text does.
    expect((await warden.put('/police-checks/settings', { validYears: 4, letterTemplate: null })).status).toBe(403);
  });

  it('prints the stored signature and leaves the line blank when asked to', async () => {
    const { cookie, admin, youth } = await club();
    const m = await trainer(admin, youth.id, 'Unterschrift');
    expect((await admin.get(`/members/${m.id}/police-checks`)).body.clubSignature).toBe(false);

    const up = await ctx.app.inject({ method: 'POST', url: '/api/v1/organization/signature', headers: { cookie, 'content-type': 'application/octet-stream' }, payload: PNG });
    expect(up.statusCode, up.body.slice(0, 200)).toBe(200);
    expect(up.json().hasSignature).toBe(true);
    expect((await admin.get(`/members/${m.id}/police-checks`)).body.clubSignature).toBe(true);
    // The image is readable for the club, never for the public: a signature anyone could fetch is one anyone could paste.
    expect((await admin.get('/organization/signature')).status).toBe(200);

    const withSig = await admin.post(`/members/${m.id}/police-checks/letter.pdf`, { taetigkeit: 'Betreuung' });
    const without = await admin.post(`/members/${m.id}/police-checks/letter.pdf`, { taetigkeit: 'Betreuung', signature: false });
    expect(withSig.status).toBe(200);
    expect(without.status).toBe(200);
    // The signed sheet carries the image, so it is the larger of the two.
    expect(String(withSig.body).length).toBeGreaterThan(String(without.body).length);

    expect((await admin.del('/organization/signature')).body).toMatchObject({ hasSignature: false });
    expect((await admin.get('/organization/signature')).status).toBe(404);
  });

  it('is refused to roles without the proofs module', async () => {
    const { cookie, admin, youth } = await club();
    const m = await trainer(admin, youth.id);
    const trainerCookie = await userWithRole(ctx.app, cookie, 'Trainer:in');
    const asTrainer = client(ctx.app, { cookie: trainerCookie });
    expect((await asTrainer.post(`/members/${m.id}/police-checks/letter.pdf`, { taetigkeit: 'X' })).status).toBe(403);
    expect((await asTrainer.put('/police-checks/settings', { validYears: 5 })).status).toBe(403);
  });

  it('takes a wording and the signature for the whole batch, and leaves settings it was not sent alone', async () => {
    const { cookie, admin, youth } = await club();
    const a = await trainer(admin, youth.id, 'Croft');
    await ctx.app.inject({ method: 'POST', url: '/api/v1/organization/signature', headers: { cookie, 'content-type': 'application/octet-stream' }, payload: PNG });

    await admin.put('/police-checks/settings', { validYears: 5, letterActivity: 'Betreuung von Kindern', letterSignature: true });
    // Changing only the validity must leave the other two standing: left out means unchanged, not back to default.
    expect((await admin.put('/police-checks/settings', { validYears: 3 })).status).toBe(200);
    expect((await admin.get('/police-checks/settings')).body).toMatchObject({ validYears: 3, letterActivity: 'Betreuung von Kindern', letterSignature: true, signatureStored: true });

    const withSig = await admin.post('/police-checks/letters.pdf', { memberIds: [a.id], taetigkeit: 'Betreuung von Kindern' });
    const without = await admin.post('/police-checks/letters.pdf', { memberIds: [a.id], taetigkeit: 'Betreuung von Kindern', signature: false });
    expect(withSig.status).toBe(200);
    expect(String(withSig.body).length).toBeGreaterThan(String(without.body).length);
  });


  it('mails the letters, builds each sheet at send time and lists who still needs printing', async () => {
    setMailer(null);
    const { admin, youth } = await club();
    const code = Date.now().toString(36).slice(-6);
    const withMail = (await admin.post('/members', { lastName: `Post${code}`, firstName: 'Mira', email: `fz-${code}@example.org`, joinDate: '2020-01-01', birthDate: '1990-04-17', street: 'Seeweg 3', postalCode: '14542', city: 'Werder' })).body as { id: string };
    await admin.post('/group-memberships', { memberId: withMail.id, groupId: youth.id, validFrom: '2020-01-01' });
    const onPaper = await trainer(admin, youth.id, 'Papier');

    // Two sends at once (a double click): each person is queued once.
    const body = { memberIds: [withMail.id, onPaper.id], taetigkeit: 'Betreuung im Zeltlager' };
    const [a, b] = await Promise.all([admin.post('/police-checks/letters/send', body), admin.post('/police-checks/letters/send', body)]);
    expect(a.status, JSON.stringify(a.body)).toBe(201);
    expect(a.body.sent + b.body.sent).toBe(1);
    const first = a.body.sent ? a.body : b.body;
    expect(first).toMatchObject({ sent: 1, toPrint: [expect.objectContaining({ reason: 'keine E-Mail-Adresse' })] });
    expect((a.body.sent ? b.body : a.body).alreadyQueued).toBe(1);

    await asOperator(() => processQueue(ctx.appDb));
    const found = (await (await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:fz-${code}@example.org`)}`)).json()).messages as { Subject: string; Attachments: number }[];
    expect(found[0]).toMatchObject({ Attachments: 1 });
    expect(found[0]!.Subject).toBe('Dein Bestätigungsschreiben für das erweiterte Führungszeugnis');
    // The letter itself is nowhere in the database: only what was typed rides along on the message.
    expect((await ctx.db.selectFrom('message').select('recipient_filter').where('kind', '=', 'police_check_letters').executeTakeFirstOrThrow()).recipient_filter)
      .toEqual({ taetigkeit: 'Betreuung im Zeltlager', signature: true });
    // And the trail still counts without naming anyone.
    expect((await admin.get('/audit-events')).body.items.find((e: { action: string }) => e.action === 'police_check.letters_printed').diff).toEqual({ anzahl: [null, 1] });
  });

  it('mails only inside the actor’s scope for communication, which can be narrower than the one for proofs', async () => {
    const { admin, youth } = await club();
    const code = Date.now().toString(36).slice(-6);
    const m = await trainer(admin, youth.id, `Fern${code}`);
    expect((await admin.patch(`/members/${m.id}`, { email: `fern-${code}@example.org` })).status).toBe(200);
    const other = (await admin.post('/groups', { name: `Schach ${code}`, shortCode: `S${code}`.slice(0, 8) })).body as { id: string };

    // Two grants: police checks for the whole club, writing to people only in the other group.
    const keys = Object.keys(((await admin.get('/roles')).body as { permissions: Record<string, string> }[])[0]!.permissions);
    const role = async (name: string, perms: Record<string, string>) => (await admin.post('/roles', { name, permissions: { ...Object.fromEntries(keys.map((k) => [k, 'none'])), ...perms } })).body.id as string;
    const invited = await admin.post('/users', { name: 'Jugendwartin', email: `jw-${code}@example.org`, grants: [
      { roleId: await role(`Zeugnisse ${code}`, { proofs: 'write', members: 'read' }), scopeGroupIds: null },
      { roleId: await role(`Post ${code}`, { communication: 'write', members: 'read' }), scopeGroupIds: [other.id] },
    ] });
    expect(invited.status, JSON.stringify(invited.body)).toBe(201);
    const accepted = await ctx.app.inject({ method: 'POST', url: '/api/v1/auth/accept-invite', payload: { token: invited.body.inviteToken, password: 'ein-sehr-langes-passwort' } });
    const narrow = client(ctx.app, { cookie: `ov_session=${accepted.cookies.find((c) => c.name === 'ov_session')!.value}` });

    // The letter she may print — the mail she may not send, and she is told which it is.
    expect((await narrow.post('/police-checks/letters.pdf', { memberIds: [m.id], taetigkeit: 'Betreuung' })).status).toBe(200);
    const r = await narrow.post('/police-checks/letters/send', { memberIds: [m.id], taetigkeit: 'Betreuung' });
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    expect(r.body).toMatchObject({ sent: 0, toPrint: [expect.objectContaining({ reason: 'außerhalb Deines Bereichs für Kommunikation' })] });
  });

  it('refuses a letter without an activity for someone no group asks for, instead of inventing one', async () => {
    const { admin } = await club();
    const plain = (await admin.post('/members', { lastName: 'Ohnegruppe', firstName: 'Mira', joinDate: '2020-01-01', birthDate: '1990-04-17', street: 'Seeweg 3', postalCode: '14542', city: 'Werder' })).body as { id: string };
    const batch = await admin.post('/police-checks/letters.pdf', { memberIds: [plain.id], taetigkeit: '' });
    expect(batch.status).toBe(400);
    expect(batch.body).toMatchObject({ type: expect.stringContaining('activity-missing') });
    const sent = await admin.post('/police-checks/letters/send', { memberIds: [plain.id], taetigkeit: '' });
    expect(sent.status).toBe(400);
    const typed = await admin.post('/police-checks/letters.pdf', { memberIds: [plain.id], taetigkeit: 'Kassenprüfung' });
    expect(typed.status).toBe(200);
  });

});
