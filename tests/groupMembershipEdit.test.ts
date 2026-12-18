import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { client, reset, setupClub, testApp } from './helpers.ts';

// Issue #232: start and end dates of a group membership can be corrected after the fact.
const ctx = await testApp();
afterAll(() => ctx.close());

let admin: ReturnType<typeof client>;
beforeEach(async () => {
  await reset(ctx.db);
  const { cookie } = await setupClub(ctx.app);
  admin = client(ctx.app, { cookie });
});

async function group(name: string, shortCode: string) {
  const res = await admin.post('/groups', { name, shortCode, kind: 'division', color: 'gruen' });
  expect(res.status).toBe(201);
  return res.body.id as string;
}

async function member() {
  const res = await admin.post('/members', { lastName: 'Muster', firstName: 'Max', joinDate: '2024-01-01' });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body as { id: string };
}

async function membership(memberId: string, groupId: string, validFrom: string, validTo?: string) {
  const res = await admin.post('/group-memberships', { memberId, groupId, validFrom, ...(validTo ? { validTo } : {}) });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body as { id: string; validFrom: string; validTo: string | null };
}

describe('Gruppenzugehörigkeit nachträglich korrigieren (#232)', () => {
  it('corrects the start date of an open membership', async () => {
    const g = await group('U17', 'U17');
    const m = await member();
    const gm = await membership(m.id, g, '2026-03-01');
    const res = await admin.patch(`/group-memberships/${gm.id}`, { validFrom: '2026-01-15' });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body).toMatchObject({ validFrom: '2026-01-15', validTo: null });
  });

  it('corrects start and end together and keeps the other field when only one is sent', async () => {
    const g = await group('U17', 'U17');
    const m = await member();
    const gm = await membership(m.id, g, '2025-09-01', '2025-12-31');
    const both = await admin.patch(`/group-memberships/${gm.id}`, { validFrom: '2025-08-01', validTo: '2026-02-28' });
    expect(both.body).toMatchObject({ validFrom: '2025-08-01', validTo: '2026-02-28' });
    const onlyEnd = await admin.patch(`/group-memberships/${gm.id}`, { validTo: '2026-01-31' });
    expect(onlyEnd.body).toMatchObject({ validFrom: '2025-08-01', validTo: '2026-01-31' });
    const reopened = await admin.patch(`/group-memberships/${gm.id}`, { validTo: null });
    expect(reopened.body).toMatchObject({ validFrom: '2025-08-01', validTo: null });
  });

  it('refuses an end before the start, with the field named', async () => {
    const g = await group('U17', 'U17');
    const m = await member();
    const gm = await membership(m.id, g, '2026-03-01');
    const res = await admin.patch(`/group-memberships/${gm.id}`, { validFrom: '2026-05-01', validTo: '2026-04-30' });
    expect(res.status).toBe(400);
    expect(res.body.errors?.[0]?.field).toBe('validTo');
  });

  it('refuses a start that would overlap another membership in the same group', async () => {
    const g = await group('U17', 'U17');
    const m = await member();
    await membership(m.id, g, '2024-01-01', '2024-12-31');
    const gm = await membership(m.id, g, '2026-01-01');
    const res = await admin.patch(`/group-memberships/${gm.id}`, { validFrom: '2024-06-01' });
    expect(res.status).toBe(409);
    expect(res.body.detail).toContain('schon in der Gruppe');
  });

  it('refuses an empty change', async () => {
    const g = await group('U17', 'U17');
    const m = await member();
    const gm = await membership(m.id, g, '2026-03-01');
    const res = await admin.patch(`/group-memberships/${gm.id}`, {});
    expect(res.status).toBe(400);
  });

  it('writes an audit entry for a corrected start with both dates', async () => {
    const g = await group('U17', 'U17');
    const m = await member();
    const gm = await membership(m.id, g, '2026-03-01');
    await admin.patch(`/group-memberships/${gm.id}`, { validFrom: '2026-01-15' });
    const rows = await ctx.db.selectFrom('audit_event').select(['action', 'diff']).where('entity_id', '=', m.id).where('action', '=', 'member.group_changed').execute();
    expect(rows).toHaveLength(1);
    expect(rows[0]?.diff).toMatchObject({ validFrom: ['2026-03-01', '2026-01-15'] });
  });

  it('logs reopening a membership (end removed) as a change, not as an ending', async () => {
    const g = await group('U17', 'U17');
    const m = await member();
    const gm = await membership(m.id, g, '2025-09-01', '2025-12-31');
    await admin.patch(`/group-memberships/${gm.id}`, { validTo: null });
    await admin.patch(`/group-memberships/${gm.id}`, { validTo: '2026-02-28' });
    const rows = await ctx.db.selectFrom('audit_event').select('action').where('entity_id', '=', m.id).where('action', 'in', ['member.group_changed', 'member.group_ended']).orderBy('id').execute();
    // First edit reopens (a change); the second sets a new end on an open membership (an ending).
    expect(rows.map((r) => r.action)).toEqual(['member.group_changed', 'member.group_ended']);
  });

  it('logs moving an existing end date as a change, not as an ending', async () => {
    const g = await group('U17', 'U17');
    const m = await member();
    const gm = await membership(m.id, g, '2025-09-01', '2025-12-31');
    await admin.patch(`/group-memberships/${gm.id}`, { validTo: '2026-01-31' });
    const rows = await ctx.db.selectFrom('audit_event').select('action').where('entity_id', '=', m.id).where('action', 'in', ['member.group_changed', 'member.group_ended']).execute();
    expect(rows.map((r) => r.action)).toEqual(['member.group_changed']);
  });
});
