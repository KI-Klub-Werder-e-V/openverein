import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { blindIndex, encrypt } from '../src/server/crypto.ts';
import { client, enrollTotp, reset, setupClub, testApp, userWithRole } from './helpers.ts';

const ctx = await testApp();
afterAll(() => ctx.close());

let admin: ReturnType<typeof client>;
let adminCookie: string;
beforeEach(async () => {
  await reset(ctx.db);
  adminCookie = (await setupClub(ctx.app)).cookie;
  admin = client(ctx.app, { cookie: adminCookie });
  await admin.patch('/organization', { street: 'Platz 1', postalCode: '12345', city: 'Musterstadt' });
});

async function familyMember(planId: string, firstName: string, birthDate: string) {
  const m = (await admin.post('/members', { firstName, lastName: 'Familie', birthDate, street: 'Weg 1', postalCode: '12345', city: 'Musterstadt', joinDate: '2026-01-01' })).body;
  await admin.patch(`/members/${m.id}/payment-method`, { paymentMethod: 'transfer' });
  await admin.post(`/members/${m.id}/fee-assignments`, { feePlanId: planId, validFrom: '2026-01-01' });
  return m;
}

describe('households', () => {
  it('bills a household on one invoice to the payer with a discount line, and refuses to drop the payer', async () => {
    const adults = (await admin.post('/fee-plans', { name: 'Erwachsene', version: { validFrom: '2020-01-01', amountCents: 12000, intervalMonths: 12 } })).body.id;
    const kids = (await admin.post('/fee-plans', { name: 'Kinder', version: { validFrom: '2020-01-01', amountCents: 6000, intervalMonths: 12 } })).body.id;
    const mum = await familyMember(adults, 'Mara', '1984-03-01');
    const kid1 = await familyMember(kids, 'Kim', '2014-05-01');
    const kid2 = await familyMember(kids, 'Kai', '2017-07-01');
    const single = await familyMember(adults, 'Solo', '1990-01-01');
    const hh = await admin.post('/households', { name: 'Familie', payerPersonId: mum.personId, memberIds: [mum.id, kid1.id, kid2.id] });
    expect(hh.status, JSON.stringify(hh.body)).toBe(201);
    await admin.post(`/households/${hh.body.id}/rules`, { validFrom: '2026-01-01', kind: 'percent', fromNth: 2, percentBp: 5000 });
    expect((await admin.post('/households', { name: 'Zweit', payerPersonId: single.personId, memberIds: [kid1.id] })).status).toBe(409);

    const run = await admin.post('/fee-runs', { until: '2026-12-31', issueDate: '2026-02-01' });
    expect(run.status, JSON.stringify(run.body)).toBe(201);
    expect(run.body.households).toEqual([expect.objectContaining({ name: 'Familie', discountCents: 6000, label: 'Familienrabatt 50 % ab dem 2. Mitglied' })]);
    expect(run.body.totals.totalCents).toBe(12000 + 6000 + 6000 + 12000 - 6000);
    expect((await admin.post(`/fee-runs/${run.body.id}/post`, {})).status).toBe(200);

    const invoices = (await admin.get('/invoices?limit=50')).body.items as { id: string; recipientName: string; totalCents: number }[];
    expect(invoices).toHaveLength(2);
    const family = invoices.find((i) => i.totalCents === 18000)!;
    const detail = (await admin.get(`/invoices/${family.id}`)).body;
    expect(detail.lines.map((l: { text: string; totalCents: number }) => l.totalCents)).toEqual([6000, 6000, 12000, -6000]);
    expect(detail.lines[0].text).toMatch(/^Familie, Kai: /);
    expect(detail.lines[3].text).toBe('Familienrabatt 50 % ab dem 2. Mitglied');

    expect((await admin.patch(`/households/${hh.body.id}`, { memberIds: [kid1.id, kid2.id] })).body.type).toContain('payer-removed');
    expect((await admin.patch(`/households/${hh.body.id}`, { memberIds: [kid1.id, kid2.id], payerPersonId: single.personId })).status).toBe(200);
  });

  it('marks a stored preview stale when the household changes', async () => {
    const plan = (await admin.post('/fee-plans', { name: 'Erwachsene', version: { validFrom: '2020-01-01', amountCents: 12000, intervalMonths: 12 } })).body.id;
    const a = await familyMember(plan, 'Anna', '1980-01-01');
    const b = await familyMember(plan, 'Ben', '1981-01-01');
    const hh = (await admin.post('/households', { name: 'Paar', payerPersonId: a.personId, memberIds: [a.id, b.id] })).body;
    const run = (await admin.post('/fee-runs', { until: '2026-12-31', issueDate: '2026-02-01' })).body;
    await admin.post(`/households/${hh.id}/rules`, { validFrom: '2026-01-01', kind: 'cap', capCents: 20000 });
    expect((await admin.post(`/fee-runs/${run.id}/post`, {})).body.type).toContain('stale-preview');
  });

  it('bills the whole household in a group run, notices in-place rule edits, and collects with the payer mandate', async () => {
    const plan = (await admin.post('/fee-plans', { name: 'Erwachsene', version: { validFrom: '2020-01-01', amountCents: 12000, intervalMonths: 12 } })).body.id;
    const youth = (await admin.post('/groups', { name: 'Jugend', shortCode: 'JUG' })).body.id;
    const parent = await familyMember(plan, 'Paula', '1980-01-01');
    const child = (await admin.post('/members', { firstName: 'Carl', lastName: 'Familie', birthDate: '2014-01-01', joinDate: '2026-01-01', groupIds: [youth] })).body;
    await admin.post(`/members/${child.id}/fee-assignments`, { feePlanId: plan, validFrom: '2026-01-01' });
    await admin.patch('/organization', { creditorId: 'DE98ZZZ09999999999' });
    await admin.post(`/members/${parent.id}/mandates`, { iban: 'DE02120300000000202051', signedOn: '2026-01-01', accountHolder: 'Paula Familie' });
    const hh = (await admin.post('/households', { name: 'Fam', payerPersonId: parent.personId, memberIds: [parent.id, child.id] })).body;
    await admin.post(`/households/${hh.id}/rules`, { validFrom: '2026-01-01', kind: 'percent', fromNth: 2, percentBp: 5000 });

    const run = (await admin.post('/fee-runs', { until: '2026-12-31', issueDate: '2026-02-01', groupId: youth })).body;
    expect(run.members.map((m: { name: string }) => m.name).sort()).toEqual(['Familie, Carl', 'Familie, Paula']);
    expect(run.households[0].discountCents).toBe(6000);
    // Same validFrom, other percentage: the stored preview is stale.
    await admin.post(`/households/${hh.id}/rules`, { validFrom: '2026-01-01', kind: 'percent', fromNth: 2, percentBp: 2500 });
    expect((await admin.post(`/fee-runs/${run.id}/post`, {})).body.type).toContain('stale-preview');
    const fresh = (await admin.post('/fee-runs', { until: '2026-12-31', issueDate: '2026-02-01' })).body;
    expect((await admin.post(`/fee-runs/${fresh.id}/post`, {})).status).toBe(200);
    const inv = (await ctx.db.selectFrom('invoice').select('recipient').where('kind', '=', 'membership').executeTakeFirstOrThrow()).recipient as { paymentMethod: string; mandateReference: string | null };
    expect(inv.paymentMethod).toBe('direct_debit');
    expect(inv.mandateReference).toBeTruthy();
    // The payer pays her own fees by transfer, but the household invoice was announced as a debit from her mandate:
    // the collection run takes it (candidates and the run's re-check follow the same rule).
    const candidates = (await admin.get('/collection-runs/candidates')).body as { readiness: string; number: string }[];
    expect(candidates.map((c) => c.readiness)).toEqual(['ok']);
  });

  it('puts the payer\'s own membership on the household invoice even when the payer is not billed, never a child\'s method', async () => {
    const kids = (await admin.post('/fee-plans', { name: 'Kinder', version: { validFrom: '2020-01-01', amountCents: 6000, intervalMonths: 12 } })).body.id;
    // The payer is a member without a fee in this run; the child is set to direct debit but there is no mandate.
    const payer = (await admin.post('/members', { firstName: 'Pia', lastName: 'Familie', birthDate: '1980-01-01', street: 'Weg 1', postalCode: '12345', city: 'Musterstadt', joinDate: '2026-01-01' })).body;
    await admin.patch(`/members/${payer.id}/payment-method`, { paymentMethod: 'transfer' });
    const kid = await familyMember(kids, 'Kim', '2014-05-01');
    await ctx.db.updateTable('member').set({ payment_method: 'direct_debit' }).where('id', '=', kid.id).execute();
    const hh = (await admin.post('/households', { name: 'Familie', payerPersonId: payer.personId, memberIds: [payer.id, kid.id] })).body;
    const run = (await admin.post('/fee-runs', { until: '2026-12-31', issueDate: '2026-02-01' })).body;
    expect((await admin.post(`/fee-runs/${run.id}/post`, {})).status).toBe(200);
    const inv = await ctx.db.selectFrom('invoice').select(['member_id', 'recipient', 'recipient_person_id']).executeTakeFirstOrThrow();
    expect(inv.recipient_person_id).toBe(payer.personId);
    expect(inv.member_id).toBe(payer.id);
    expect((inv.recipient as { paymentMethod: string; membershipNumber: string }).paymentMethod).toBe('transfer');
    expect((inv.recipient as { membershipNumber: string }).membershipNumber).toBe(payer.membershipNumber);

    // Dissolving a household changes billing: it needs fee rights like every other household change.
    const perms = (await admin.get('/roles')).body.find((r: { name: string }) => r.name === 'Admin').permissions as Record<string, string>;
    await admin.post('/roles', { name: 'Mitgliederpflege', permissions: { ...Object.fromEntries(Object.keys(perms).map((m) => [m, 'read'])), members: 'write' } });
    const clerk = client(ctx.app, { cookie: await userWithRole(ctx.app, adminCookie, 'Mitgliederpflege') });
    expect((await clerk.del(`/households/${hh.id}`)).status).toBe(403);
    expect((await admin.del(`/households/${hh.id}`)).status).toBe(204);
  });
});

describe('household suggestions', () => {
  const IBAN = 'DE02120300000000202051';
  const OTHER = 'DE75512108001245126199';

  /** Member with a direct-debit mandate on the given account. */
  async function withMandate(firstName: string, iban: string, holder: string, lastName = 'Konto') {
    const m = (await admin.post('/members', { firstName, lastName, street: 'Weg 1', postalCode: '12345', city: 'Musterstadt', joinDate: '2026-01-01' })).body;
    await admin.patch(`/members/${m.id}/payment-method`, { paymentMethod: 'direct_debit' });
    const r = await admin.post(`/members/${m.id}/mandates`, { signedOn: '2026-01-15', accountHolder: holder, iban });
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    return m;
  }

  it('uses the entire common surname independently of multiple or external account holders', async () => {
    await withMandate('Thomas', IBAN, 'von Muster-Test Thomas', 'von Muster-Test');
    const julia = await withMandate('Julia', IBAN, 'J. Beispiel und A. Extern', 'von Muster-Test');
    expect((await admin.get('/households/suggestions')).body[0].suggestedName).toBe('Familie von Muster-Test');
    await admin.patch(`/members/${julia.id}`, { lastName: 'Beispiel' });
    expect((await admin.get('/households/suggestions')).body[0].suggestedName).toBe('Haushalt');
  });

  it('renames with members write alone, validates the name and audits the change', async () => {
    const m = await withMandate('Eva', IBAN, 'Eva Konto');
    const created = await admin.post('/households', { name: 'Alter Name', payerPersonId: m.personId, memberIds: [m.id] });
    const path = `/households/${created.body.id}`;
    const reader = await userWith('Leserecht', [{ permissions: { members: 'read' } }]);
    expect((await reader.patch(path, { name: 'Versuch' })).status).toBe(403);
    const writer = await userWith('Schreibrecht', [{ permissions: { members: 'write' } }]);
    for (const name of ['   ', 'x'.repeat(101)]) expect((await writer.patch(path, { name })).status).toBe(400);
    expect((await writer.patch(path, { name: ' Neuer Name ' })).status).toBe(200);
    expect((await admin.get('/households')).body).toEqual([{ ...created.body, name: 'Neuer Name' }]);
    const events = await ctx.db.selectFrom('audit_event').select('diff').where('action', '=', 'household.updated').where('entity_id', '=', created.body.id).execute();
    expect(events).toEqual([{ diff: expect.objectContaining({ name: ['Alter Name', 'Neuer Name'] }) }]);
  });

  it('groups members paying from one account, names the holder, and shows only the last four digits', async () => {
    const mum = await withMandate('Mara', IBAN, 'Mara Konto');
    const kid1 = await withMandate('Kim', IBAN, 'Mara Konto');
    const kid2 = await withMandate('Kai', IBAN, 'Mara Konto');
    await withMandate('Solo', OTHER, 'Solo Konto');

    const list = (await admin.get('/households/suggestions')).body;
    expect(list).toHaveLength(1);
    const [s] = list;
    expect(s.memberIds.sort()).toEqual([mum.id, kid1.id, kid2.id].sort());
    expect(s.accountHolder).toBe('Mara Konto');
    expect(s.ibanLast4).toBe('2051');
    expect(s.household).toBeNull();
    // The full IBAN has no business in a suggestion list.
    expect(JSON.stringify(s)).not.toContain(IBAN);
    expect(s.members.filter((m: { isAccountHolder: boolean }) => m.isAccountHolder).map((m: { memberId: string }) => m.memberId)).toEqual([mum.id]);
  });

  it('matches the holder whichever way round the name was typed', async () => {
    const a = await withMandate('Max', IBAN, 'Mustermann, Max');
    await withMandate('Moritz', IBAN, 'Mustermann, Max');
    const [s] = (await admin.get('/households/suggestions')).body;
    // The member is called "Max Mustermann", the holder was typed "Mustermann, Max".
    await admin.patch(`/members/${a.id}`, { lastName: 'Mustermann' });
    const after = (await admin.get('/households/suggestions')).body[0];
    expect(s.members.every((m: { isAccountHolder: boolean }) => !m.isAccountHolder)).toBe(true);
    expect(after.members.filter((m: { isAccountHolder: boolean }) => m.isAccountHolder)).toHaveLength(1);
  });

  it('points at the household the account already has, instead of a second one beside it', async () => {
    const mum = await withMandate('Mara', IBAN, 'Mara Konto');
    const kid = await withMandate('Kim', IBAN, 'Mara Konto');
    const hh = await admin.post('/households', { name: 'Familie Konto', payerPersonId: mum.personId, memberIds: [mum.id] });
    expect(hh.status, JSON.stringify(hh.body)).toBe(201);
    const [s] = (await admin.get('/households/suggestions')).body;
    expect(s.household).toMatchObject({ id: hh.body.id, name: 'Familie Konto', memberIds: [mum.id] });
    // Nachzutragen ist nur Kim; Mara steht zur Begründung dabei.
    expect(s.members.filter((m: { inHousehold: boolean }) => !m.inHousehold).map((m: { memberId: string }) => m.memberId)).toEqual([kid.id]);
    expect(s.memberIds.sort()).toEqual([mum.id, kid.id].sort());
  });

  it('stays quiet when everyone on the account is already in that household', async () => {
    const mum = await withMandate('Mara', IBAN, 'Mara Konto');
    const kid = await withMandate('Kim', IBAN, 'Mara Konto');
    expect((await admin.post('/households', { name: 'Familie Konto', payerPersonId: mum.personId, memberIds: [mum.id, kid.id] })).status).toBe(201);
    expect((await admin.get('/households/suggestions')).body).toEqual([]);
  });

  it('stays quiet when the account leads into two different households', async () => {
    const a = await withMandate('Mara', IBAN, 'Mara Konto');
    const b = await withMandate('Kim', IBAN, 'Mara Konto');
    await withMandate('Kai', IBAN, 'Mara Konto');
    expect((await admin.post('/households', { name: 'Haushalt A', payerPersonId: a.personId, memberIds: [a.id] })).status).toBe(201);
    expect((await admin.post('/households', { name: 'Haushalt B', payerPersonId: b.personId, memberIds: [b.id] })).status).toBe(201);
    // Wohin Kai gehört, ist nicht zu entscheiden: lieber schweigen als raten.
    expect((await admin.get('/households/suggestions')).body).toEqual([]);
  });

  it('forgets a dismissed group, but suggests it again once another sibling joins', async () => {
    const a = await withMandate('Mara', IBAN, 'Mara Konto');
    const b = await withMandate('Kim', IBAN, 'Mara Konto');
    expect((await admin.post('/households/suggestions/dismiss', { memberIds: [b.id, a.id] })).status).toBe(204);
    expect((await admin.get('/households/suggestions')).body).toEqual([]);
    // A third mandate on the same account is a different group, so the question is asked afresh.
    await withMandate('Kai', IBAN, 'Mara Konto');
    expect((await admin.get('/households/suggestions')).body).toHaveLength(1);
  });

  it('picks the holder who is in the group, not whoever sorts first', async () => {
    // Two mandates on one account, the holder typed differently on each.
    // Mara first: her id sorts first, so „whoever comes first“ would pick her own abbreviated spelling.
    const mum = await withMandate('Mara', IBAN, 'M. Konto');
    await withMandate('Kim', IBAN, 'Mara Konto');
    const [s] = (await admin.get('/households/suggestions')).body;
    expect(s.memberIds).toHaveLength(2);
    // Mara is a member of the group, so her spelling wins — whichever id happens to sort first.
    expect(s.accountHolder).toBe('Mara Konto');
    expect(s.members.filter((m: { isAccountHolder: boolean }) => m.isAccountHolder).map((m: { memberId: string }) => m.memberId)).toEqual([mum.id]);
  });

  it('keeps clubs apart: the same account in another club does not join the group', async () => {
    const mum = await withMandate('Mara', IBAN, 'Mara Konto');
    const kid = await withMandate('Kim', IBAN, 'Mara Konto');
    // A second club on the very same account, written directly (the test instance runs single-tenant).
    const org = await ctx.db.insertInto('organization').values({ name: 'Anderer Verein' } as never).returning('id').executeTakeFirstOrThrow();
    for (const nr of ['1', '2']) {
      const person = await ctx.db.insertInto('person').values({ organization_id: org.id, first_name: 'Fremd', last_name: `Konto${nr}` } as never).returning('id').executeTakeFirstOrThrow();
      await ctx.db.insertInto('member').values({ organization_id: org.id, person_id: person.id, membership_number: nr, status: 'active', join_date: '2024-01-01' }).execute();
      await ctx.db.insertInto('sepa_mandate').values({ organization_id: org.id, person_id: person.id, reference: `FREMD-${nr}`, signed_on: '2024-02-01', account_holder: 'Mara Konto', iban_encrypted: encrypt(IBAN), iban_hash: blindIndex(IBAN), iban_last4: IBAN.slice(-4), status: 'active' } as never).execute();
    }
    const list = (await admin.get('/households/suggestions')).body;
    expect(list).toHaveLength(1);
    expect(list[0].memberIds.sort()).toEqual([mum.id, kid.id].sort());
  });

  /**
   * A user with the given roles, each either club-wide or scoped to a group, with a second factor set up:
   * without one nobody sees an IBAN at all (#164), and every test here would pass for the wrong reason.
   */
  async function userWith(label: string, roles: { permissions: Record<string, string>; restrictedFields?: string[]; scopeGroupIds?: string[] | null }[]) {
    const keys = Object.keys(((await admin.get('/roles')).body as { permissions: Record<string, string> }[])[0]!.permissions);
    const none = Object.fromEntries(keys.map((k) => [k, 'none']));
    const grants = [];
    for (const [i, r] of roles.entries()) {
      const role = await admin.post('/roles', { name: `${label} ${i + 1}`, permissions: { ...none, ...r.permissions }, restrictedFields: r.restrictedFields ?? [] });
      expect(role.status, JSON.stringify(role.body)).toBe(201);
      grants.push({ roleId: role.body.id, scopeGroupIds: r.scopeGroupIds ?? null });
    }
    const invited = await admin.post('/users', { name: label, email: `${label.replace(/\W+/g, '-').toLowerCase()}@example.org`, grants });
    expect(invited.status, JSON.stringify(invited.body)).toBe(201);
    const accepted = await ctx.app.inject({ method: 'POST', url: '/api/v1/auth/accept-invite', payload: { token: invited.body.inviteToken, password: 'ein-sehr-langes-passwort' } });
    const cookie = `ov_session=${accepted.cookies.find((c) => c.name === 'ov_session')!.value}`;
    await enrollTotp(ctx.app, cookie);
    return client(ctx.app, { cookie });
  }

  it('refuses the search to a role that may not see the IBAN', async () => {
    await withMandate('Mara', IBAN, 'Mara Konto');
    await withMandate('Kim', IBAN, 'Mara Konto');
    const user = await userWith('Ohne IBAN', [{ permissions: { members: 'read', sepa: 'read' }, restrictedFields: ['iban'] }]);
    const r = await user.get('/households/suggestions');
    expect(r.status).toBe(403);
    expect(JSON.stringify(r.body)).toContain('IBAN');
  });

  it('refuses the search without SEPA rights: the hits are bank data', async () => {
    await withMandate('Mara', IBAN, 'Mara Konto');
    await withMandate('Kim', IBAN, 'Mara Konto');
    const user = await userWith('Ohne SEPA', [{ permissions: { members: 'write' } }]);
    expect((await user.get('/households/suggestions')).status).toBe(403);
    // Wegräumen darf sie auch nicht, wer sie nicht sieht.
    expect((await user.post('/households/suggestions/dismiss', { memberIds: [crypto.randomUUID(), crypto.randomUUID()] })).status).toBe(403);
  });

  it('refuses the search when only a group-scoped role opens the IBAN', async () => {
    const group = (await admin.post('/groups', { name: 'Turnen', shortCode: 'TU', kind: 'division', color: 'gruen' })).body.id;
    await withMandate('Mara', IBAN, 'Mara Konto');
    await withMandate('Kim', IBAN, 'Mara Konto');
    // Vereinsweit mit gesperrter IBAN, dazu eine Abteilungsrolle ohne Sperre: zusammengefasst ergäbe das
    // „IBAN nicht gesperrt“ — die Vorschläge gelten aber für den ganzen Verein.
    const user = await userWith('Gemischt', [
      { permissions: { members: 'read', sepa: 'read' }, restrictedFields: ['iban'] },
      { permissions: { members: 'read', sepa: 'read' }, scopeGroupIds: [group] },
    ]);
    const r = await user.get('/households/suggestions');
    expect(r.status).toBe(403);
    expect(JSON.stringify(r.body)).toContain('IBAN');
  });
});
