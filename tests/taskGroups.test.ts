import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { setMailer } from '../src/server/mail/transport.ts';
import { client, reset, setupClub, testApp, userWithRole } from './helpers.ts';

const ctx = await testApp();
afterAll(() => ctx.close());
const MAILPIT = process.env.MAILPIT_URL ?? 'http://localhost:18025';

let admin: ReturnType<typeof client>;
let adminCookie: string;
let board: string;
let vera: ReturnType<typeof client>;
let bruno: ReturnType<typeof client>;
let cora: ReturnType<typeof client>;
let coraMember: string;

/** A member with an address; an access with the same address (any case) belongs to the same person. */
const member = async (firstName: string, lastName: string, email: string | null, groupId?: string) => {
  const id = (await admin.post('/members', { firstName, lastName, email, joinDate: '2024-01-01' })).body.id as string;
  if (groupId) expect((await admin.post('/group-memberships', { memberId: id, groupId, validFrom: '2024-01-01' })).status).toBe(201);
  return id;
};
const mailsTo = async (to: string) => {
  const q = encodeURIComponent(`subject:"Neue Aufgabe" to:${to}`);
  return ((await (await fetch(`${MAILPIT}/api/v1/search?query=${q}`)).json()).messages as unknown[]).length;
};

beforeEach(async () => {
  await reset(ctx.db);
  setMailer(null);
  await fetch(`${MAILPIT}/api/v1/messages`, { method: 'DELETE' });
  adminCookie = (await setupClub(ctx.app)).cookie;
  admin = client(ctx.app, { cookie: adminCookie });
  board = (await admin.post('/groups', { name: 'Vorstand', shortCode: 'VS', kind: 'board' })).body.id;
  // Two board members with an access, one board member without, one access outside the board.
  await member('Vera', 'Vorsitz', 'Vera@Example.org', board);
  await member('Bruno', 'Beisitz', 'bruno@example.org', board);
  await member('Dieter', 'Daheim', 'dieter@example.org', board);
  coraMember = await member('Cora', 'Cassier', 'cora@example.org');
  vera = client(ctx.app, { cookie: await userWithRole(ctx.app, adminCookie, 'Trainer:in', null, 'vera@example.org') });
  bruno = client(ctx.app, { cookie: await userWithRole(ctx.app, adminCookie, 'Trainer:in', null, 'bruno@example.org') });
  cora = client(ctx.app, { cookie: await userWithRole(ctx.app, adminCookie, 'Trainer:in', null, 'cora@example.org') });
});

describe('a task for a group', () => {
  it('names the group and counts the accesses that belong to it', async () => {
    const t = await admin.post('/tasks', { title: 'Protokoll genehmigen', assigneeGroupId: board });
    expect(t.status, JSON.stringify(t.body)).toBe(201);
    expect(t.body).toMatchObject({ assignee: null, assigneeGroup: { id: board, name: 'Vorstand', people: 2 }, canEdit: true });
    const groups = (await admin.get('/tasks/groups')).body as { id: string; name: string; people: number }[];
    expect(groups.find((g) => g.id === board)).toMatchObject({ name: 'Vorstand', people: 2 });
  });

  it('is "mine" for the members of the group with an access, and for nobody else', async () => {
    const t = (await admin.post('/tasks', { title: 'Protokoll genehmigen', assigneeGroupId: board })).body;
    const ids = async (c: typeof admin, filter = 'mine') => ((await c.get(`/tasks?filter=${filter}`)).body as { id: string }[]).map((x) => x.id);
    expect(await ids(vera)).toEqual([t.id]);
    expect(await ids(bruno)).toEqual([t.id]);
    expect(await ids(cora)).toEqual([]);
    expect(await ids(admin)).toEqual([]);
    // Everybody still sees every open task.
    expect(await ids(cora, 'open')).toEqual([t.id]);
    // The count in the overview agrees with the list.
    expect((await vera.get('/overview/counts')).body.myTasks).toBe(1);
    expect((await cora.get('/overview/counts')).body.myTasks).toBe(0);
  });

  it('lets the group edit and finish it, and nobody else', async () => {
    const t = (await admin.post('/tasks', { title: 'Protokoll genehmigen', assigneeGroupId: board })).body;
    expect((await cora.get('/tasks')).body[0]).toMatchObject({ canEdit: false });
    expect((await cora.patch(`/tasks/${t.id}`, { done: true })).status).toBe(403);
    expect((await vera.get('/tasks')).body[0]).toMatchObject({ canEdit: true });
    expect((await vera.patch(`/tasks/${t.id}`, { done: true })).body).toMatchObject({ done: true });
    // The task stays done for the whole group, it is not a copy per person.
    expect((await bruno.get('/tasks?filter=mine')).body).toEqual([]);
    expect((await bruno.get('/tasks?filter=done')).body).toHaveLength(1);
  });

  it('follows the group: someone who joins sees it, someone who leaves does not', async () => {
    const t = (await admin.post('/tasks', { title: 'Protokoll genehmigen', assigneeGroupId: board })).body;
    expect((await cora.get('/tasks?filter=mine')).body).toEqual([]);
    const joined = await admin.post('/group-memberships', { memberId: coraMember, groupId: board, validFrom: '2024-01-01' });
    expect(joined.status).toBe(201);
    expect((await cora.get('/tasks?filter=mine')).body.map((x: { id: string }) => x.id)).toEqual([t.id]);
    expect((await admin.get(`/tasks`)).body[0].assigneeGroup.people).toBe(3);
    // Leaving ends the membership: the task is no longer hers.
    expect((await admin.patch(`/group-memberships/${joined.body.id}`, { validTo: '2025-01-31' })).status).toBe(200);
    expect((await cora.get('/tasks?filter=mine')).body).toEqual([]);
    expect((await cora.patch(`/tasks/${t.id}`, { done: true })).status).toBe(403);
  });

  it('mails every access of the group once, not the one who gave the task, and nobody on a later edit', async () => {
    const t = await admin.post('/tasks', { title: 'Protokoll genehmigen', assigneeGroupId: board });
    await new Promise((r) => setTimeout(r, 400));
    expect(await mailsTo('vera@example.org')).toBe(1);
    expect(await mailsTo('bruno@example.org')).toBe(1);
    expect(await mailsTo('cora@example.org')).toBe(0);
    expect(await mailsTo('dieter@example.org')).toBe(0);
    await admin.patch(`/tasks/${t.body.id}`, { note: 'Bis Freitag' });
    await new Promise((r) => setTimeout(r, 300));
    expect(await mailsTo('vera@example.org')).toBe(1);
  });

  it('takes one assignee at a time and refuses a group that does not exist', async () => {
    const me = (await admin.get('/auth/me')).body.id;
    const both = await admin.post('/tasks', { title: 'x', assigneeUserId: me, assigneeGroupId: board });
    expect(both.status).toBe(400);
    expect(JSON.stringify(both.body)).toContain('assigneeGroupId');
    const missing = await admin.post('/tasks', { title: 'x', assigneeGroupId: '01a00000-0000-7000-8000-000000000000' });
    expect(missing.status).toBe(400);
    const t = (await admin.post('/tasks', { title: 'y', assigneeUserId: me })).body;
    // Naming a group takes the person away, naming a person takes the group away, null clears only its own side.
    expect((await admin.patch(`/tasks/${t.id}`, { assigneeGroupId: board })).body).toMatchObject({ assignee: null, assigneeGroup: { id: board } });
    expect((await admin.patch(`/tasks/${t.id}`, { assigneeUserId: me })).body).toMatchObject({ assignee: { id: me }, assigneeGroup: null });
    expect((await admin.patch(`/tasks/${t.id}`, { assigneeGroupId: board })).status).toBe(200);
    expect((await admin.patch(`/tasks/${t.id}`, { assigneeGroupId: null })).body).toMatchObject({ assignee: null, assigneeGroup: null });
    expect((await admin.patch(`/tasks/${t.id}`, { assigneeUserId: me, assigneeGroupId: board })).status).toBe(400);
  });

  it('refuses a group without any access, but lets a task keep its group when the last one leaves', async () => {
    const empty = (await admin.post('/groups', { name: 'Kasse', shortCode: 'KA', kind: 'team' })).body.id;
    await member('Dora', 'Dahinten', 'dora@example.org', empty);
    const refused = await admin.post('/tasks', { title: 'x', assigneeGroupId: empty });
    expect(refused.status).toBe(400);
    expect(JSON.stringify(refused.body)).toContain('assigneeGroupId');
    const t = (await admin.post('/tasks', { title: 'y', assigneeGroupId: board })).body;
    expect((await admin.patch(`/tasks/${t.id}`, { assigneeGroupId: empty })).status).toBe(400);
    // Everybody with an access leaves: the same group may be sent again, e.g. with a new title.
    await ctx.db.updateTable('group_membership').set({ valid_to: '2025-01-31' }).where('group_id', '=', board).execute();
    expect((await admin.patch(`/tasks/${t.id}`, { title: 'z', assigneeGroupId: board })).status).toBe(200);
  });

  it('does not count former members or an archived group', async () => {
    await member('Frieda', 'Früher', 'frieda@example.org', board);
    await userWithRole(ctx.app, adminCookie, 'Trainer:in', null, 'frieda@example.org');
    expect((await admin.get('/tasks/groups')).body.find((g: { id: string }) => g.id === board).people).toBe(3);
    await ctx.db.updateTable('member').set({ status: 'former' }).where('person_id', 'in', ctx.db.selectFrom('person').select('id').where('email', '=', 'frieda@example.org')).execute();
    expect((await admin.get('/tasks/groups')).body.find((g: { id: string }) => g.id === board).people).toBe(2);
    await ctx.db.updateTable('club_group').set({ archived_at: new Date() }).where('id', '=', board).execute();
    expect((await admin.get('/tasks/groups')).body.find((g: { id: string }) => g.id === board)).toBeUndefined();
    expect((await admin.post('/tasks', { title: 'x', assigneeGroupId: board })).status).toBe(400);
  });
});
