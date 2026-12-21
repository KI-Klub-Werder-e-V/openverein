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

const names = (r: { body: { items: { lastName: string }[] } }) => r.body.items.map((i) => i.lastName).sort();

describe('member facets and saved views', () => {
  it('filters by age, join date, payment method, open balance and exit range', async () => {
    const thisYear = new Date().getFullYear();
    await admin.post('/members', { lastName: 'Kind', birthDate: `${thisYear - 10}-01-01`, joinDate: '2024-03-01' });
    const adult = (await admin.post('/members', { lastName: 'Erwachsen', birthDate: `${thisYear - 40}-01-01`, joinDate: '2015-01-01' })).body;
    const gone = (await admin.post('/members', { lastName: 'Weg', joinDate: '2010-01-01' })).body;
    await admin.post(`/members/${gone.id}/resign`, { noticeDate: '2022-09-01', exitDate: '2022-12-31' });
    await admin.patch(`/members/${adult.id}/payment-method`, { paymentMethod: 'transfer' });
    const inv = (await admin.post('/invoices', { memberId: adult.id, lines: [{ text: 'Beitrag', unitCents: 1000 }] })).body;
    await admin.post(`/invoices/${inv.id}/issue`, {});

    expect(names(await admin.get('/members?ageTo=17'))).toEqual(['Kind']);
    expect(names(await admin.get('/members?ageFrom=18'))).toEqual(['Erwachsen']);
    expect(names(await admin.get('/members?joinFrom=2024-01-01'))).toEqual(['Kind']);
    expect(names(await admin.get('/members?paymentMethod=transfer'))).toEqual(['Erwachsen']);
    expect(names(await admin.get('/members?openBalance=true'))).toEqual(['Erwachsen']);
    expect(names(await admin.get('/members?exitFrom=2022-01-01&exitTo=2022-12-31&includeFormer=true'))).toEqual(['Weg']);
    expect(names(await admin.get('/members?mandate=none&household=no&ageTo=17'))).toEqual(['Kind']);
    expect(names(await admin.get('/members?exitFrom=2022-01-01'))).toEqual(['Weg']); // exit ranges include former members
    // Facets need the right to see what they filter on.
    const group = (await admin.post('/groups', { name: 'Alle', shortCode: 'ALL' })).body.id;
    const trainer = client(ctx.app, { cookie: await userWithRole(ctx.app, cookie, 'Trainer:in', [group]) });
    expect((await trainer.get('/members?openBalance=true')).status).toBe(403);
    expect((await trainer.get('/members?mandate=active')).status).toBe(403);
    const adviser = client(ctx.app, { cookie: await userWithRole(ctx.app, cookie, 'Steuerberatung', null) });
    expect((await adviser.get('/members?ageFrom=18')).status).toBe(403);
  });

  it('saves private views, shares them with a role only with settings rights', async () => {
    const mine = await admin.post('/member-views', { name: 'Jugend', params: 'alter_bis=17&gruppe=x' });
    expect(mine.status, JSON.stringify(mine.body)).toBe(201);
    const roles = (await admin.get('/roles')).body as { id: string; name: string }[];
    const trainerRole = roles.find((r) => r.name === 'Trainer:in')!;
    const shared = await admin.post('/member-views', { name: 'Für Trainer', params: 'offen=true', sharedRoleId: trainerRole.id });
    expect(shared.body.shared).toBe(true);
    const group = (await admin.post('/groups', { name: 'Tennis', shortCode: 'TEN' })).body.id;
    const trainer = client(ctx.app, { cookie: await userWithRole(ctx.app, cookie, 'Trainer:in', [group]) });
    expect((await trainer.get('/member-views')).body.map((v: { name: string }) => v.name)).toEqual(['Für Trainer']);
    expect((await trainer.post('/member-views', { name: 'X', params: '', sharedRoleId: trainerRole.id })).status).toBe(403);
    expect((await trainer.del(`/member-views/${shared.body.id}`)).status).toBe(403);
    expect((await admin.del(`/member-views/${mine.body.id}`)).status).toBe(204);
  });

  it('does not let an admin delete (or even find) another user\'s private view', async () => {
    const trainer = client(ctx.app, { cookie: await userWithRole(ctx.app, cookie, 'Trainer:in') });
    const own = await trainer.post('/member-views', { name: 'Meine', params: 'alter_bis=17' });
    expect(own.status).toBe(201);
    expect((await admin.del(`/member-views/${own.body.id}`)).status).toBe(404);
    expect((await trainer.del(`/member-views/${own.body.id}`)).status).toBe(204);
  });

  it('keeps honours views in their own scope and shares both milestone selections', async () => {
    const roles = (await admin.get('/roles')).body as { id: string; name: string }[];
    const trainerRole = roles.find((r) => r.name === 'Trainer:in')!;
    const list = '/member-views?scope=honours';
    const saved = await admin.post(list, {
      name: 'Vereinsehrungen', params: 'jahr=2027&jubilaeen=75,25,50,25&geburtstage=100,18,18', sharedRoleId: trainerRole.id,
    });
    expect(saved.status).toBe(201);
    expect(Object.fromEntries(new URLSearchParams(saved.body.params))).toEqual({ jubilaeen: '25,50,75', geburtstage: '18,100' });
    expect((await admin.post(list, { name: 'Alter', params: 'geburtstage=31' })).status).toBe(400);
    const privateView = await admin.post(list, { name: 'Privat', params: 'jubilaeen=100' });
    expect(privateView.status).toBe(201);
    expect((await admin.post(list, { name: 'Ungültig', params: 'jubilaeen=19' })).status).toBe(400);
    expect((await admin.post(list, { name: 'Mehrdeutig', params: 'jubilaeen=25&jubilaeen=50' })).status).toBe(400);
    expect((await admin.get('/member-views')).body).toEqual([]);

    const trainer = client(ctx.app, { cookie: await userWithRole(ctx.app, cookie, 'Trainer:in') });
    expect((await trainer.get(list)).body).toEqual([expect.objectContaining({ id: saved.body.id, shared: true, mine: false })]);
    expect((await trainer.post(list, { name: 'Teilen', params: 'jubilaeen=25', sharedRoleId: trainerRole.id })).status).toBe(403);
    const savedPath = `/member-views/${saved.body.id}`;
    expect((await admin.del(savedPath)).status).toBe(404);
    expect((await trainer.del(`${savedPath}?scope=honours`)).status).toBe(403);
    expect((await admin.del(`${savedPath}?scope=honours`)).status).toBe(204);
  });

  it('applies a shared honours view within the reader’s group permissions', async () => {
    const group = await admin.post('/groups', { name: 'Tennis', shortCode: 'TEN' });
    expect(group.status).toBe(201);
    const inScope = await admin.post('/members', { lastName: 'Tennisjubilar', joinDate: '2002-05-01', groupIds: [group.body.id] });
    const outOfScope = await admin.post('/members', { lastName: 'Anderer Jubilar', joinDate: '2002-05-01' });
    const otherMilestone = await admin.post('/members', { lastName: 'Tennis ohne 25 Jahre', joinDate: '2017-05-01', groupIds: [group.body.id] });
    expect(inScope.status).toBe(201);
    expect(outOfScope.status).toBe(201);
    expect(otherMilestone.status).toBe(201);

    const roles = (await admin.get('/roles')).body as { id: string; name: string }[];
    const trainerRole = roles.find((r) => r.name === 'Trainer:in')!;
    const list = '/member-views?scope=honours';
    const saved = await admin.post(list, { name: '25 Jahre Mitgliedschaft', params: 'jubilaeen=25', sharedRoleId: trainerRole.id });
    expect(saved.status).toBe(201);
    const trainer = client(ctx.app, { cookie: await userWithRole(ctx.app, cookie, 'Trainer:in', [group.body.id]) });
    const visible = await trainer.get(list);
    expect(visible.status).toBe(200);
    expect(visible.body).toEqual([expect.objectContaining({ id: saved.body.id, shared: true, mine: false })]);

    const anniversaryYears = new URLSearchParams(visible.body[0].params).get('jubilaeen');
    const report = `/reports/honours?year=2027&anniversaryYears=${anniversaryYears}`;
    const unrestricted = await admin.get(report);
    expect(unrestricted.status).toBe(200);
    expect(unrestricted.body.anniversaries.map((h: { memberId: string }) => h.memberId).sort()).toEqual([inScope.body.id, outOfScope.body.id].sort());
    const restricted = await trainer.get(report);
    expect(restricted.status).toBe(200);
    expect(restricted.body.anniversaries.map((h: { memberId: string }) => h.memberId)).toEqual([inScope.body.id]);
  });

  it('updates only the owner’s filters and preserves the view and its role sharing', async () => {
    const roles = (await admin.get('/roles')).body as { id: string; name: string }[];
    const trainerRole = roles.find((r) => r.name === 'Trainer:in')!;
    const saved = await admin.post('/member-views?scope=honours', { name: 'Ehrungen', params: 'jubilaeen=25', sharedRoleId: trainerRole.id });
    expect(saved.status).toBe(201);
    const path = `/member-views/${saved.body.id}`;
    const honoursPath = `${path}?scope=honours`;
    const trainer = client(ctx.app, { cookie: await userWithRole(ctx.app, cookie, 'Trainer:in') });
    expect((await trainer.patch(honoursPath, { params: 'jubilaeen=50' })).status).toBe(404);
    const own = await trainer.post('/member-views', { name: 'Traineransicht', params: 'alter_bis=18' });
    expect(own.status).toBe(201);
    expect((await admin.patch(`/member-views/${own.body.id}`, { params: 'alter_bis=20' })).status).toBe(404);
    expect((await admin.patch(path, { params: 'jubilaeen=50' })).status).toBe(404);
    expect((await admin.patch(honoursPath, { params: 'jubilaeen=19' })).status).toBe(400);
    expect((await admin.patch(honoursPath, { params: 'jubilaeen=25&jubilaeen=50' })).status).toBe(400);
    expect((await admin.patch(honoursPath, { params: 'jubilaeen=50', sharedRoleId: null })).status).toBe(400);

    const updated = await admin.patch(honoursPath, { params: 'jahr=2028&jubilaeen=75,50,50' });
    expect(updated.status).toBe(200);
    expect(updated.body).toEqual({ ...saved.body, params: 'jubilaeen=50%2C75' });
    expect((await trainer.get('/member-views?scope=honours')).body).toEqual([{ ...updated.body, mine: false }]);
    expect((await admin.patch(honoursPath, { params: 'jubilaeen=50,75' })).status).toBe(200);
    expect(await ctx.db.selectFrom('audit_event').select('diff').where('action', '=', 'member_view.updated').where('entity_id', '=', saved.body.id).execute()).toEqual([{ diff: null }]);
  });

  it('rejects case-insensitive duplicates across concurrent creates within one scope and owner', async () => {
    const [first, second] = await Promise.all([
      admin.post('/member-views', { name: 'Übungsgruppe', params: '' }),
      admin.post('/member-views', { name: '  ÜBUNGSGRUPPE  ', params: '' }),
    ]);
    expect([first.status, second.status].sort()).toEqual([201, 409]);
    const saved = first.status === 201 ? first : second;
    const conflict = first.status === 409 ? first : second;
    expect(conflict.headers['content-type']).toContain('application/problem+json');
    expect(conflict.body).toMatchObject({ type: 'https://openverein.org/problems/member-view-name-exists', existingViewIds: [saved.body.id] });
    expect((await admin.get('/member-views')).body).toEqual([saved.body]);
    expect((await admin.post('/member-views?scope=honours', { name: 'übungsgruppe', params: '' })).status).toBe(201);
    const trainer = client(ctx.app, { cookie: await userWithRole(ctx.app, cookie, 'Trainer:in') });
    expect((await trainer.post('/member-views', { name: 'übungsgruppe', params: '' })).status).toBe(201);
  });

  it('rejects concurrent creates that match stored names with surrounding whitespace', async () => {
    const saved = await admin.post('/member-views', { name: 'Jugendgruppe', params: 'alter_bis=18' });
    expect(saved.status).toBe(201);
    const owner = await ctx.db.selectFrom('saved_view').select(['organization_id', 'owner_id'])
      .where('id', '=', saved.body.id).executeTakeFirstOrThrow();
    const paddedName = '  Jugendgruppe  ';
    const legacyName = '\tJUGENDGRUPPE\u00a0';
    await ctx.db.updateTable('saved_view').set({ name: paddedName }).where('id', '=', saved.body.id).execute();
    const legacy = await ctx.db.insertInto('saved_view')
      .values({ ...owner, name: legacyName, params: 'alter_bis=20', shared_role_id: null })
      .returning('id').executeTakeFirstOrThrow();

    const conflicts = await Promise.all([
      admin.post('/member-views', { name: 'jugendgruppe', params: '' }),
      admin.post('/member-views', { name: '\tJugendGruppe\u00a0', params: 'alter_bis=21' }),
    ]);
    for (const conflict of conflicts) {
      expect(conflict.status).toBe(409);
      expect(conflict.body.existingViewIds).toHaveLength(2);
      expect(conflict.body.existingViewIds).toEqual(expect.arrayContaining([saved.body.id, legacy.id]));
    }

    const remaining = await admin.get('/member-views');
    expect(remaining.status).toBe(200);
    expect(remaining.body).toHaveLength(2);
    expect(remaining.body).toEqual(expect.arrayContaining([
      { ...saved.body, name: paddedName },
      expect.objectContaining({ id: legacy.id, name: legacyName, params: 'alter_bis=20' }),
    ]));
  });

  it('leaves legacy duplicates editable by id and keeps names and updates within the current club', async () => {
    const saved = await admin.post('/member-views', { name: 'Jugend', params: 'alter_bis=18' });
    expect(saved.status).toBe(201);
    const owner = await ctx.db.selectFrom('saved_view').select(['organization_id', 'owner_id']).where('id', '=', saved.body.id).executeTakeFirstOrThrow();
    const legacy = await ctx.db.insertInto('saved_view').values({ ...owner, name: 'JUGEND', params: 'alter_bis=20', shared_role_id: null }).returning('id').executeTakeFirstOrThrow();
    const otherOrg = await ctx.db.insertInto('organization').values({ name: 'Anderer Verein' }).returning('id').executeTakeFirstOrThrow();
    const other = await ctx.db.insertInto('saved_view').values({ ...owner, organization_id: otherOrg.id, name: 'Verein', params: '', shared_role_id: null }).returning('id').executeTakeFirstOrThrow();
    expect((await admin.patch(`/member-views/${other.id}`, { params: 'alter_bis=16' })).status).toBe(404);
    expect((await admin.post('/member-views', { name: 'VEREIN', params: '' })).status).toBe(201);

    const conflict = await admin.post('/member-views', { name: 'jugend', params: 'alter_bis=21' });
    expect(conflict.status).toBe(409);
    expect(conflict.body.existingViewIds).toHaveLength(2);
    expect(conflict.body.existingViewIds).toEqual(expect.arrayContaining([saved.body.id, legacy.id]));
    expect((await admin.patch(`/member-views/${legacy.id}`, { params: 'alter_bis=21' })).status).toBe(200);
    expect((await admin.get('/member-views')).body).toEqual(expect.arrayContaining([
      saved.body,
      expect.objectContaining({ id: legacy.id, name: 'JUGEND', params: 'alter_bis=21' }),
    ]));
  });
});
