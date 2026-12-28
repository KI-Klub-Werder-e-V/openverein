import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { addDays } from '../src/shared/dates.ts';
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
const today = () => new Date().toISOString().slice(0, 10);

describe('general assembly', () => {
  it('invites within the notice period, records attendance and votes, closes and freezes the minutes', async () => {
    const a = (await admin.post('/members', { firstName: 'Anna', lastName: 'Anwesend', email: 'anna@example.org', joinDate: '2020-01-01' })).body;
    await admin.post('/members', { firstName: 'Bert', lastName: 'Brief', joinDate: '2020-01-01' });
    const input = { title: 'Ordentliche Mitgliederversammlung 2027', heldOn: addDays(today(), 30), startsAt: '19:30', place: 'Vereinsheim', noticeDays: 14, items: [{ title: 'Bericht des Vorstands' }, { title: 'Entlastung des Vorstands', isVote: true }] };
    const created = await admin.post('/assemblies', input);
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    expect(created.body).toMatchObject({ inviteBy: addDays(today(), 16), eligible: 2 });

    // Too late: the notice period cannot be kept.
    const late = (await admin.post('/assemblies', { ...input, heldOn: addDays(today(), 7) })).body;
    expect((await admin.post(`/assemblies/${late.id}/invite`, {})).status).toBe(409);

    const inv = await admin.post(`/assemblies/${created.body.id}/invite`, {});
    expect(inv.status, JSON.stringify(inv.body)).toBe(200);
    expect(inv.body.sent).toBe(1);
    expect(inv.body.letters).toEqual([expect.objectContaining({ name: 'Brief, Bert', reason: 'keine E-Mail-Adresse' })]);
    const msg = await ctx.db.selectFrom('message').select(['subject', 'body']).executeTakeFirstOrThrow();
    expect(msg.subject).toContain('Einladung: Ordentliche Mitgliederversammlung 2027');
    expect(msg.body).toContain('2. Entlastung des Vorstands');
    expect((await admin.put(`/assemblies/${created.body.id}`, input)).status).toBe(409);

    // Only who could take part that day: someone who joins later is refused.
    const later = (await admin.post('/members', { lastName: 'Spaeter', joinDate: addDays(today(), 60) })).body;
    expect((await admin.put(`/assemblies/${created.body.id}/attendance`, { memberIds: [a.id, later.id] })).status).toBe(400);
    await admin.put(`/assemblies/${created.body.id}/attendance`, { memberIds: [a.id] });
    const vote = created.body.items[1].id;
    await admin.put(`/assemblies/${created.body.id}/items/${vote}`, { votesYes: 1, votesNo: 0, votesAbstain: 0, outcome: 'Der Vorstand ist entlastet.' });
    const closed = await admin.post(`/assemblies/${created.body.id}/close`, { chair: 'Erika Mustermann', minutesBy: 'Max Muster' });
    expect(closed.body).toMatchObject({ attendees: [a.id], chair: 'Erika Mustermann' });
    expect((await admin.put(`/assemblies/${created.body.id}/items/${vote}`, { votesYes: 5, votesNo: 0, votesAbstain: 0, outcome: null })).status).toBe(409);
    // The closed assembly row itself is frozen too, and a closed one is not invited.
    await expect(ctx.db.updateTable('assembly').set({ title: 'Anders' }).where('id', '=', created.body.id).execute()).rejects.toThrow(/closed/);
    const pdf = await ctx.app.inject({ url: `/api/v1/assemblies/${created.body.id}/minutes.pdf`, headers: { cookie } });
    expect(pdf.rawPayload.subarray(0, 5).toString()).toBe('%PDF-');

    const trainer = client(ctx.app, { cookie: await userWithRole(ctx.app, cookie, 'Trainer:in', null) });
    expect((await trainer.post('/assemblies', input)).status).toBe(403);
  });

  it('keeps the eligible count of a closed assembly when the membership changes later', async () => {
    await admin.post('/members', { firstName: 'Anna', lastName: 'Anwesend', joinDate: '2020-01-01' });
    const input = { title: 'Mitgliederversammlung', heldOn: addDays(today(), 30), startsAt: '19:30', place: 'Vereinsheim', noticeDays: 14, items: [{ title: 'Bericht des Vorstands' }] };
    const created = (await admin.post('/assemblies', input)).body;
    expect(created.eligible).toBe(1);
    await admin.post(`/assemblies/${created.id}/close`, { chair: 'Erika Mustermann', minutesBy: 'Max Muster' });
    // A member who joins before the day would count now, but not in the closed minutes.
    await admin.post('/members', { lastName: 'Nachzuegler', joinDate: '2020-06-01' });
    expect((await admin.get(`/assemblies/${created.id}`)).body.eligible).toBe(1);
    const pdf = await ctx.app.inject({ url: `/api/v1/assemblies/${created.id}/minutes.pdf`, headers: { cookie } });
    expect(pdf.statusCode).toBe(200);
  });

  it('invites a board meeting to its group only and counts that group', async () => {
    const board = (await admin.post('/groups', { name: 'Vorstand', shortCode: 'VS', kind: 'board' })).body.id;
    await admin.post('/members', { firstName: 'Vera', lastName: 'Vorsitz', email: 'vera@example.org', joinDate: '2020-01-01', groupIds: [board] });
    await admin.post('/members', { firstName: 'Max', lastName: 'Mitglied', email: 'max@example.org', joinDate: '2020-01-01' });
    const input = { kind: 'board', groupId: board, title: 'Vorstandssitzung', heldOn: addDays(today(), 10), startsAt: '19:00', place: 'Online', noticeDays: 7, items: [{ title: 'Beschlüsse', isVote: true }] };
    expect((await admin.post('/assemblies', { ...input, groupId: null })).status).toBe(400);
    const m = await admin.post('/assemblies', input);
    expect(m.body).toMatchObject({ kind: 'board', eligible: 1 });
    expect((await admin.post(`/assemblies/${m.body.id}/invite`, {})).body.sent).toBe(1);
    const to = await ctx.db.selectFrom('delivery').select('email').execute();
    expect(to.map((d) => d.email)).toEqual(['vera@example.org']);
  });

  it('changes the agenda until it is closed, keeps results and asks for confirmation after the invitation', async () => {
    await admin.post('/members', { firstName: 'Anna', lastName: 'Anwesend', email: 'anna@example.org', joinDate: '2020-01-01' });
    const a = (await admin.post('/assemblies', { title: 'MV', heldOn: addDays(today(), 30), startsAt: '19:30', place: 'Vereinsheim', items: [{ title: 'Bericht' }, { title: 'Entlastung', isVote: true }, { title: 'Verschiedenes' }] })).body;
    const url = `/assemblies/${a.id}/items`;
    const [report, vote, misc] = a.items;
    await admin.put(`${url}/${vote.id}`, { votesYes: 3, votesNo: 0, votesAbstain: 1, outcome: 'Entlastet.' });

    // New order, one point added, one removed, one renamed; the vote keeps its result.
    const changed = await admin.put(url, { expectedItemIds: a.items.map((i: { id: string }) => i.id), items: [{ id: vote.id, title: 'Entlastung des Vorstands', isVote: true }, { title: 'Antrag Flutlicht', isVote: true }, { id: report.id, title: 'Bericht' }] });
    expect(changed.status, JSON.stringify(changed.body)).toBe(200);
    expect(changed.body.items).toMatchObject([
      { position: 1, id: vote.id, title: 'Entlastung des Vorstands', votesYes: 3, votesAbstain: 1, outcome: 'Entlastet.' },
      { position: 2, title: 'Antrag Flutlicht', isVote: true, votesYes: null },
      { position: 3, id: report.id },
    ]);
    const now = changed.body.items.map((i: { id: string; title: string; isVote: boolean }) => ({ id: i.id, title: i.title, isVote: i.isVote }));
    const expectedItemIds = now.map((i: { id: string }) => i.id);

    // A recorded result is never dropped silently; a stale page (the removed point) is refused.
    expect((await admin.put(url, { expectedItemIds, items: now.slice(1) })).body.type).toContain('has-result');
    expect((await admin.put(url, { expectedItemIds, items: [{ ...now[0], isVote: false }, ...now.slice(1)] })).body.type).toContain('has-result');
    expect((await admin.put(url, { expectedItemIds, items: [...now, { id: misc.id, title: 'Verschiedenes' }] })).body.type).toContain('agenda-changed');

    // Someone else changed the agenda since this page was loaded: their point is not dropped.
    expect((await admin.put(url, { expectedItemIds: expectedItemIds.slice(0, 2), items: now.slice(0, 2) })).body.type).toContain('agenda-changed');
    expect((await admin.put(url, { expectedItemIds, items: [...now, now[0]] })).status).toBe(409);
    expect((await admin.put(url, { expectedItemIds, items: [] })).status).toBe(400);
    expect((await admin.put(`${url}/${report.id}`, { votesYes: 5, votesNo: null, votesAbstain: null, outcome: null })).body.type).toContain('no-vote');
    const before = await ctx.db.selectFrom('audit_event').select('diff').where('action', '=', 'assembly.agenda').orderBy('id', 'desc').executeTakeFirstOrThrow();
    expect(before.diff).not.toHaveProperty('confirmedAfterInvitation');

    await admin.post(`/assemblies/${a.id}/invite`, {});
    expect((await ctx.db.selectFrom('message').select('body').executeTakeFirstOrThrow()).body).toContain('2. Antrag Flutlicht');
    expect((await admin.put(url, { expectedItemIds, items: [...now, { title: 'Dringlichkeitsantrag' }] })).status).toBe(409);
    expect((await admin.put(url, { expectedItemIds, items: [...now, { title: 'Dringlichkeitsantrag' }], confirmAfterInvitation: true })).body.items).toHaveLength(4);
    const log = await ctx.db.selectFrom('audit_event').select('diff').where('action', '=', 'assembly.agenda').orderBy('id', 'desc').executeTakeFirstOrThrow();
    expect(JSON.stringify(log.diff)).toContain('4. Dringlichkeitsantrag');
    expect(log.diff).toMatchObject({ confirmedAfterInvitation: [null, true] });

    const trainer = client(ctx.app, { cookie: await userWithRole(ctx.app, cookie, 'Trainer:in', null) });
    expect((await trainer.put(url, { expectedItemIds, items: now, confirmAfterInvitation: true })).status).toBe(403);
    await admin.post(`/assemblies/${a.id}/close`, { chair: 'Erika', minutesBy: 'Max' });
    expect((await admin.put(url, { expectedItemIds, items: now, confirmAfterInvitation: true })).status).toBe(409);
  });
});
