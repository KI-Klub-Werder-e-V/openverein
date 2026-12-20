import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { client, enrollTotp, reset, setupClub, testApp } from './helpers.ts';

const ctx = await testApp();
afterAll(() => ctx.close());

let admin: ReturnType<typeof client>;
let groupA: string;
let groupB: string;
let inA: string;
let inB: string;

beforeEach(async () => {
  await reset(ctx.db);
  admin = client(ctx.app, { cookie: (await setupClub(ctx.app)).cookie });
  groupA = (await admin.post('/groups', { name: 'Gruppe A', shortCode: 'GA' })).body.id;
  groupB = (await admin.post('/groups', { name: 'Gruppe B', shortCode: 'GB' })).body.id;
  const add = async (lastName: string, groupId: string) =>
    (await admin.post('/members', { firstName: 'Eva', lastName, email: `${lastName.toLowerCase()}@example.org`, phone: '0301234567', note: `Notiz ${lastName}`, birthDate: '2012-05-04', joinDate: '2024-01-01', groupIds: [groupId] })).body.id as string;
  inA = await add('Alpha', groupA);
  inB = await add('Beta', groupB);
});

/** A role that reads members, with the given fields hidden. */
const role = async (name: string, restrictedFields: string[]) => {
  const base = (await admin.get('/roles')).body.find((r: { name: string }) => r.name === 'Trainer:in');
  const res = await admin.post('/roles', { name, permissions: { ...base.permissions, members: 'read' }, restrictedFields });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body.id as string;
};

/** A user holding these grants, signed in with a second factor. */
const userWith = async (email: string, grants: { roleId: string; scopeGroupIds: string[] | null }[]) => {
  const created = await admin.post('/users', { name: 'Test ' + email, email, grants });
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  const res = await ctx.app.inject({ method: 'POST', url: '/api/v1/auth/accept-invite', payload: { token: created.body.inviteToken, password: 'ein-sehr-langes-passwort' } });
  expect(res.statusCode, res.body).toBe(200);
  const cookie = `ov_session=${res.cookies.find((c) => c.name === 'ov_session')!.value}`;
  if (res.json().mfa?.required) await enrollTotp(ctx.app, cookie);
  return client(ctx.app, { cookie });
};

const byName = (items: { lastName: string }[]) => Object.fromEntries(items.map((i) => [i.lastName, i])) as Record<string, Record<string, unknown>>;

describe('field rights follow the member, not the account (roles with different restrictions per group)', () => {
  // Group A: e-mail, phone, birth date and note hidden. Group B: nothing hidden.
  async function twoRoles() {
    const closed = await role('Nur Name', ['email', 'phone', 'birth_date', 'note']);
    const open = await role('Mit Kontakt', []);
    return userWith('zwei@example.org', [{ roleId: closed, scopeGroupIds: [groupA] }, { roleId: open, scopeGroupIds: [groupB] }]);
  }

  it('shows the restricted fields only for members of the group whose role opens them', async () => {
    const user = await twoRoles();
    const list = byName((await user.get('/members')).body.items);
    expect(Object.keys(list).sort()).toEqual(['Alpha', 'Beta']);
    expect(list.Alpha).not.toHaveProperty('email');
    expect(list.Alpha).not.toHaveProperty('phone');
    expect(list.Alpha).not.toHaveProperty('birthDate');
    expect(list.Beta).toMatchObject({ email: 'beta@example.org', phone: '0301234567', birthDate: '2012-05-04' });

    const a = (await user.get(`/members/${inA}`)).body;
    expect(a).not.toHaveProperty('email');
    expect(a).not.toHaveProperty('note');
    expect(JSON.stringify(a)).not.toContain('alpha@example.org');
    const b = (await user.get(`/members/${inB}`)).body;
    expect(b).toMatchObject({ email: 'beta@example.org', note: 'Notiz Beta' });
  });

  it('keeps the same split in the CSV export', async () => {
    const user = await twoRoles();
    const csv = (await user.get('/members/export.csv')).body as string;
    expect(csv).toContain('beta@example.org');
    expect(csv).not.toContain('alpha@example.org');
    expect(csv).not.toContain('0301234567'.repeat(2));
    const rows = csv.split('\r\n').filter(Boolean).map((l) => l.split(';'));
    const col = rows[0]!.indexOf('E-Mail');
    expect(rows.find((r) => r.includes('Alpha'))![col]).toBe('');
    expect(rows.find((r) => r.includes('Beta'))![col]).toBe('beta@example.org');
  });

  it('does not search or filter on a value the account may not see for that member', async () => {
    const user = await twoRoles();
    const names = async (url: string) => ((await user.get(url)).body.items as { lastName: string }[]).map((i) => i.lastName).sort();
    // The address of a member outside the opening group finds nothing, the one inside does.
    expect(await names('/members?q=alpha@example')).toEqual([]);
    expect(await names('/members?q=beta@example')).toEqual(['Beta']);
    // Facets on a field answer only for the members it is open for.
    expect(await names('/members?email=present')).toEqual(['Beta']);
    expect(await names('/members?ageFrom=10&ageTo=20')).toEqual(['Beta']);
  });

  it('writes a restricted field only on members the opening role covers', async () => {
    const closed = await role('Schreibt nur Name', ['email']);
    const open = await role('Schreibt alles', []);
    const base = (await admin.get('/roles')).body.find((r: { id: string }) => r.id === open);
    for (const id of [closed, open]) await admin.patch(`/roles/${id}`, { permissions: { ...base.permissions, members: 'write' } });
    const user = await userWith('schreibt@example.org', [{ roleId: closed, scopeGroupIds: [groupA] }, { roleId: open, scopeGroupIds: [groupB] }]);
    const forbidden = await user.patch(`/members/${inA}`, { email: 'neu-a@example.org' });
    expect(forbidden.status, JSON.stringify(forbidden.body)).toBe(403);
    const allowed = await user.patch(`/members/${inB}`, { email: 'neu-b@example.org' });
    expect(allowed.status, JSON.stringify(allowed.body)).toBe(200);
  });

  it('refuses what has no member to ask about when the field shows only in some groups', async () => {
    const user = await twoRoles();
    // A sort by e-mail would order the hidden values of group A by their content.
    expect((await user.get('/members?sort=email')).status).toBe(403);
  });
});

describe('roles that agree behave as before', () => {
  it('one restricted role hides the field for all its members', async () => {
    const closed = await role('Nur Name', ['email']);
    const user = await userWith('eins@example.org', [{ roleId: closed, scopeGroupIds: [groupA, groupB] }]);
    const list = byName((await user.get('/members')).body.items);
    expect(list.Alpha).not.toHaveProperty('email');
    expect(list.Beta).not.toHaveProperty('email');
    expect((await user.get('/members?q=alpha@example')).body.items).toEqual([]);
    expect((await user.get('/members?email=present')).status).toBe(403);
  });

  it('a role without the restriction opens it for its own groups, whatever other roles hide elsewhere', async () => {
    const open = await role('Mit Kontakt', []);
    const user = await userWith('offen@example.org', [{ roleId: open, scopeGroupIds: [groupA] }]);
    const list = byName((await user.get('/members')).body.items);
    expect(Object.keys(list)).toEqual(['Alpha']);
    expect(list.Alpha).toMatchObject({ email: 'alpha@example.org' });
  });

  it('a club-wide role without the restriction opens the field for everyone, next to a restricted one', async () => {
    const closed = await role('Nur Name', ['email']);
    const open = await role('Mit Kontakt', []);
    const user = await userWith('weit@example.org', [{ roleId: closed, scopeGroupIds: [groupA] }, { roleId: open, scopeGroupIds: null }]);
    const list = byName((await user.get('/members')).body.items);
    expect(list.Alpha).toMatchObject({ email: 'alpha@example.org' });
    expect(list.Beta).toMatchObject({ email: 'beta@example.org' });
    expect((await user.get('/members?email=present')).status).toBe(200);
  });
});
