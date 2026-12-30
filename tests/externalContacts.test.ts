import { afterAll, beforeEach, expect, it } from 'vitest';
import { emailHash } from '../src/server/mail/worker.ts';
import { contactInput, type Contact } from '../src/shared/contacts.ts';
import { contactCsv, readContacts } from '../src/web/lib/contactCsv.ts';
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

const company = {
  companyName: 'Bühne GmbH', type: 'sponsor', email: 'info@example.org', street: 'Platz 2',
  billingStreet: 'Hafen 3', billingCity: 'Werder', billingPostalCode: '14542',
  representatives: 'Anna Nord\nKim West', phone: '+49 30 123', note: '=1+2; "intern"',
};
const lines = [{ text: 'Werbung', unitCents: 1590 }];

it('round trips contacts through CSV and validates a complete batch before writing', async () => {
  const csv = contactCsv([contactInput.parse(company)]);
  expect(csv).toContain("'=1+2");
  const rows = readContacts(csv);
  expect(rows[0]).toMatchObject(company);
  expect((await admin.post('/contacts/import', [...rows, {}])).status).toBe(400);
  expect((await admin.get('/contacts')).body).toEqual([]);
  expect((await admin.post('/contacts/import', rows)).body).toEqual({ count: 1 });
  expect((await admin.get('/contacts')).body[0]).toMatchObject(company);
  expect(await ctx.db.selectFrom('member').select('id').execute()).toEqual([]);
});

it('issues to a contact, preserves the billing snapshot and rejects inactive or ambiguous recipients', async () => {
  const created = await admin.post('/contacts', company);
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  const contactId = created.body.id;
  const invoice = { contactId, lines };
  expect((await admin.post('/invoices', { ...invoice, memberId: crypto.randomUUID() })).status).toBe(400);
  const draft = await admin.post('/invoices', invoice);
  expect(draft.status, JSON.stringify(draft.body)).toBe(201);
  expect(draft.body.memberId).toBeNull();
  const path = `/invoices/${draft.body.id}`;
  const issued = await admin.post(path + '/issue');
  expect(issued.status, JSON.stringify(issued.body)).toBe(200);
  expect(issued.body.recipient.lines).toEqual(['Bühne GmbH', 'Hafen 3', '14542 Werder']);
  const pending = await admin.post('/invoices', invoice);
  const url = '/contacts/' + contactId;
  const update = () => ctx.app.inject({
    method: 'PATCH', url: '/api/v1' + url, headers: { cookie, 'if-match': `"${created.body.version}"` },
    payload: { billingStreet: 'Weg 4', status: 'inactive' },
  });
  expect((await update()).statusCode).toBe(200);
  expect((await update()).statusCode).toBe(412);
  expect((await admin.get(url)).body).toMatchObject({ ...company, billingStreet: 'Weg 4', status: 'inactive' });
  expect((await admin.post(`/invoices/${pending.body.id}/issue`)).status).toBe(409);
  expect((await admin.post('/invoices', invoice)).status).toBe(404);
  expect((await admin.get(path)).body.recipient.lines).toContain('Hafen 3');
  expect((await admin.get(url + '/history')).body.invoices).toMatchObject([{ id: draft.body.id, cents: 1590 }]);
});

it('separates contacts from member lists, honours suppression and records group mail deliveries', async () => {
  const list = [company, { lastName: 'Nord', email: 'info@example.org' }, { lastName: 'Süd', email: 's@example.org' },
    { lastName: 'West', email: 'w@example.org' }, { lastName: 'Ost' }, { ...company, status: 'archived' }];
  await admin.post('/contacts/import', list);
  const contacts = (await admin.get('/contacts')).body as Contact[];
  expect(contacts).toHaveLength(6);
  const org = await ctx.db.selectFrom('organization').select('id').executeTakeFirstOrThrow();
  await ctx.db.insertInto('suppression').values({ organization_id: org.id, email_hash: emailHash('s@example.org'), reason: 'manual' }).execute();
  const filter = { mode: 'contacts', contactIds: contacts.map(c => c.id) };
  expect((await admin.post('/messages/recipients', { filter: { mode: 'all' } })).body.recipients).toEqual([]);
  const result = await admin.post('/messages/recipients', { filter });
  expect(result.body.excluded).toHaveLength(3);
  expect(result.body.recipients).toHaveLength(2);
  const contactId = result.body.recipients[0].contactId;
  const sent = await admin.post('/messages', { subject: 'Termin', body: 'Hallo {{name}}', filter });
  expect(sent.status, JSON.stringify(sent.body)).toBe(201);
  expect((await admin.get(`/contacts/${contactId}/history`)).body.messages).toMatchObject([{ id: sent.body.id, subject: 'Termin' }]);
  const group = await admin.post('/groups', { name: 'Chor', shortCode: 'CHR' });
  const lead = client(ctx.app, { cookie: await userWithRole(ctx.app, cookie, 'Abteilungsleitung', [group.body.id]) });
  expect((await lead.get('/contacts')).status).toBe(403);
  expect((await lead.post('/messages/recipients', { filter })).status).toBe(403);
});

it('keeps long imported notes readable and removes extra fields on erasure', async () => {
  const { id } = (await admin.post('/contacts', company)).body;
  const note = 'x'.repeat(8001);
  await ctx.db.updateTable('person').set({ note }).where('id', '=', id).execute();
  expect((await admin.get('/contacts')).body[0].note).toBe(note);
  const path = '/contacts/' + id;
  expect((await admin.patch(path, { status: 'inactive' })).body).toMatchObject({ note, status: 'inactive' });
  expect((await admin.patch(path, { note })).status).toBe(400);
  expect((await admin.patch(path, { companyName: '' })).status).toBe(400);
  expect((await admin.patch(path, { billingCity: '' })).status).toBe(400);
  expect((await admin.post(`/persons/${id}/anonymise`)).status).toBe(200);
  expect((await admin.get('/contacts')).body).toEqual([]);
  expect((await ctx.db.selectFrom('person').select('contact_details').where('id', '=', id).executeTakeFirstOrThrow()).contact_details).toBeNull();
});

it('supports reusable tags, including old categories, explicit removal and CSV', async () => {
  const legacy = readContacts('Firma oder Organisation;Kontaktart\nBühne;Sponsor');
  expect((await admin.post('/contacts/import', legacy)).status).toBe(200);
  const [contact] = (await admin.get('/contacts')).body;
  expect(contact.tags).toEqual(['Sponsor']);
  const path = '/contacts/' + contact.id;
  const updated = await admin.patch(path, { tags: [' Sponsor ', 'sponsor', 'Live-Musik'] });
  expect(updated.body.tags).toEqual(['Sponsor', 'Live-Musik']);
  expect(readContacts(contactCsv([updated.body]))[0]?.tags).toEqual(updated.body.tags);
  expect((await admin.patch(path, { city: 'Werder' })).body.tags).toEqual(updated.body.tags);
  expect((await admin.patch(path, { tags: ['A,B'] })).status).toBe(400);
  expect((await admin.patch(path, { tags: [] })).status).toBe(200);
  expect((await admin.get(path)).body).toMatchObject({ type: 'sponsor', tags: [] });
  expect((await admin.post('/contacts', { lastName: 'Nord' })).body.tags).toEqual([]);
});

it('allows dunning fees and cancellation after archiving a contact', async () => {
  const { id } = (await admin.post('/contacts', company)).body;
  const draft = await admin.post('/invoices', { contactId: id, lines });
  const path = '/invoices/' + draft.body.id;
  expect((await admin.post(path + '/issue', { issueDate: '2026-01-01' })).status).toBe(200);
  expect((await admin.patch('/contacts/' + id, { status: 'archived' })).body.status).toBe('archived');
  expect((await admin.post('/invoices', { contactId: id, lines })).status).toBe(404);
  await ctx.db.updateTable('organization').set({
    dunning_levels: JSON.stringify([{ level: 1, label: 'Mahnung', days: 14, feeCents: 500 }]) as never,
  }).execute();
  const reminder = await admin.post(path + '/dunning', { level: 1 });
  expect(reminder.status, JSON.stringify(reminder.body)).toBe(200);
  const fee = await ctx.db.selectFrom('invoice').select('total_cents').where('recipient_person_id', '=', id)
    .where('kind', '=', 'dunning_fee').executeTakeFirstOrThrow();
  expect(fee.total_cents).toBe(500);
  expect((await admin.post(path + '/cancel', {})).status).toBe(200);
});

it('does not expose or reactivate a person archived as a duplicate', async () => {
  const { id } = (await admin.post('/contacts', company)).body;
  await ctx.db.updateTable('person').set({ status: 'archived' }).where('id', '=', id).execute();
  expect((await admin.get('/contacts')).body).toEqual([]);
  expect((await admin.get('/contacts/' + id)).status).toBe(404);
  const patch = await ctx.app.inject({ method: 'PATCH', url: '/api/v1/contacts/' + id, headers: { cookie }, payload: { status: 'active' } });
  expect(patch.statusCode).toBe(404);
});

it.each(['email', 'phone', 'note'])('denies club-wide access when %s is hidden', async field => {
  const name = 'Ohne ' + field;
  const role = await admin.post('/roles', { name, permissions: { members: 'write' }, restrictedFields: [field] });
  expect(role.status).toBe(201);
  const restricted = client(ctx.app, { cookie: await userWithRole(ctx.app, cookie, name) });
  expect((await restricted.get('/contacts')).status).toBe(403);
  expect((await restricted.post('/contacts', company)).status).toBe(403);
});

it('never turns a selection of contacts into letters for members', async () => {
  const member = await admin.post('/members', { firstName: 'Eva', lastName: 'Brief', joinDate: '2024-01-01', street: 'Am See 1', postalCode: '14542', city: 'Werder' });
  expect(member.status, JSON.stringify(member.body)).toBe(201);
  const { id } = (await admin.post('/contacts', company)).body;
  const filter = { mode: 'contacts', contactIds: [id] };
  // In a selection of members, the member without e-mail gets a letter.
  expect((await admin.post('/messages/letter-recipients', { filter: { mode: 'all' } })).body.recipients).toHaveLength(1);
  expect((await admin.post('/messages/letter-recipients', { filter })).body).toEqual({ recipients: [], excluded: [] });
  expect((await admin.post('/messages/recipients', { filter })).body.withoutEmail).toEqual([]);
  const sent = await admin.post('/messages', { subject: 'Termin', body: 'Hallo {{name}}', filter });
  expect(sent.status, JSON.stringify(sent.body)).toBe(201);
  expect(sent.body).toMatchObject({ letterCount: 0, withoutEmail: [] });
  expect((await admin.get('/messages/' + sent.body.id)).body.letters).toBeNull();
  // A message that only recorded its filter (no letter list) is rebuilt from it: still no member in it.
  await ctx.db.updateTable('message').set({ recipient_filter: JSON.stringify(filter) }).where('id', '=', sent.body.id).execute();
  expect((await admin.get('/messages/' + sent.body.id)).body.letters).toBeNull();
});
