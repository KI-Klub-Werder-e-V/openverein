import { randomUUID } from 'node:crypto';
import { sql } from 'kysely';
import { afterAll, beforeEach, expect, it } from 'vitest';
import { audit } from '../src/server/audit.ts';
import { setMailer } from '../src/server/mail/transport.ts';
import { processQueue } from '../src/server/mail/worker.ts';
import { client, reset, setupClub, testApp, userWithRole } from './helpers.ts';

const ctx = await testApp();
const { db, app } = ctx;
const path = '/auth/me/notifications';
const application = 'application.received';
const resignation = 'portal.resignation_requested';
const expense = 'expense_claim.submitted';
const emails: { to: string; subject: string; text: string }[] = [];
let admin: ReturnType<typeof client>;
let cookie: string;
let org: string;
let id: string;
beforeEach(async () => {
  await reset(db);
  setMailer({ sendMail: async (mail: typeof emails[number]) => { emails.push(mail); } } as never);
  const setup = await setupClub(app);
  cookie = setup.cookie;
  admin = client(app, { cookie });
  org = setup.me.organization.id;
  id = setup.me.id;
  emails.length = 0;
});
afterAll(async () => { setMailer(null); await ctx.close(); });
const emit = (action: string, entityId = randomUUID() as string, organization = org) =>
  db.transaction().execute((tx) => audit(tx, organization, null, { action, entityType: 'test', entityId }));

it('defaults off, accepts only personal changes and never catches up paused or cancelled mail', async () => {
  const options = (await admin.get(path)).body.options;
  expect(options.map((o: { enabled: boolean }) => o.enabled)).toEqual([false, false, false]);
  expect((await admin.put(path, { userId: randomUUID(), paused: true })).status).toBe(400);
  expect((await admin.put(path, { action: 'unknown', enabled: true })).status).toBe(403);
  const token = (await admin.post('/personal-tokens', { name: 'Test', access: 'write' })).body.token;
  expect((await client(app, { token }).put(path, { paused: true })).status).toBe(403);
  await emit(application);
  expect((await admin.put(path, { action: application, enabled: true })).status).toBe(200);
  await emit(application);
  await admin.put(path, { paused: true });
  await emit(application);
  expect((await admin.put(path, { paused: false })).body.options[0].enabled).toBe(true);
  await emit('application.spam');
  await emit(expense);
  expect(await processQueue(db)).toBe(0);
  await emit(application);
  await admin.put(path, { action: application, enabled: false });
  expect(await processQueue(db)).toBe(0);
  expect(emails).toHaveLength(0);
});

it('isolates clubs and same-role users and sends once with overlapping custom permissions', async () => {
  const other = client(app, { cookie: await userWithRole(app, cookie, 'Admin', null, 'other@example.org') });
  const role = await admin.post('/roles', { name: 'Antragsprüfung', permissions: { members: 'write' }, restrictedFields: [] });
  expect(role.status, JSON.stringify(role.body)).toBe(201);
  await db.insertInto('role_grant').values({ organization_id: org, user_id: id, role_id: role.body.id, scope_group_ids: null }).execute();
  expect((await admin.put(path, { action: application, enabled: true })).body.options).toHaveLength(3);
  expect((await other.get(path)).body.options[0].enabled).toBe(false);
  emails.length = 0;
  const club = await db.insertInto('organization').values({ name: 'Anderer Verein' }).returning('id').executeTakeFirstOrThrow();
  await emit(application, randomUUID(), club.id);
  const record = randomUUID();
  await emit(application, record);
  await processQueue(db);
  await processQueue(db);
  expect(emails).toHaveLength(1);
  expect(emails[0]).toMatchObject({ to: 'erika@example.org', subject: expect.stringContaining('Neuer Mitgliedsantrag') });
  expect(emails[0]!.text).toContain('/antraege');
  expect(emails[0]!.text).not.toContain(record);
});

it('limits a custom membership role to its own groups at send time', async () => {
  const group = (await admin.post('/groups', { name: 'Tennis', shortCode: 'TEN' })).body.id;
  const member = async (groupIds: string[]) => (await admin.post('/members', { firstName: 'Ada', lastName: 'Test', joinDate: '2020-01-01', groupIds })).body.id;
  const inside = await member([group]);
  const outside = await member([]);
  const role = await admin.post('/roles', { name: 'Tennisleitung', permissions: { members: 'write' }, restrictedFields: [] });
  const scoped = client(app, { cookie: await userWithRole(app, cookie, role.body.name, [group]) });
  expect((await scoped.put(path, { action: application, enabled: true })).status).toBe(403);
  expect((await scoped.put(path, { action: resignation, enabled: true })).body.options).toMatchObject([{ action: resignation, enabled: true }]);
  emails.length = 0;
  await emit(resignation, outside);
  await emit(resignation, inside);
  await processQueue(db);
  expect(emails.map((m) => m.to)).toEqual(['tennisleitung@example.org']);
});

it('checks deactivation, role loss and second factor again before sending', async () => {
  await admin.put(path, { action: expense, enabled: true });
  await admin.put(path, { action: application, enabled: true });
  await emit(expense);
  await processQueue(db);
  expect(emails[0]?.text).toContain('/buchhaltung/belege');
  await emit(expense);
  await db.updateTable('app_user').set({ totp_enabled_at: null }).where('id', '=', id).execute();
  await processQueue(db);
  await emit(application);
  await db.updateTable('app_user').set({ status: 'disabled' }).where('id', '=', id).execute();
  await processQueue(db);
  await db.updateTable('app_user').set({ status: 'active' }).where('id', '=', id).execute();
  await emit(application);
  await db.deleteFrom('role_grant').where('user_id', '=', id).execute();
  await processQueue(db);
  expect(emails).toHaveLength(1);
});

it('keeps the original event on SMTP failure and checks rights on retry', async () => {
  await admin.put(path, { action: application, enabled: true });
  let calls = 0;
  setMailer({ sendMail: async () => { calls++; throw new Error('offline'); } } as never);
  await emit(application);
  await processQueue(db);
  expect(calls).toBe(1);
  await sql`update notification_queue set due_at = now()`.execute(db);
  await db.deleteFrom('role_grant').where('user_id', '=', id).execute();
  expect(await processQueue(db)).toBe(1);
  expect(calls).toBe(1);
  expect(await db.selectFrom('audit_event').select('id').where('action', '=', application).execute()).toHaveLength(1);
});

it('delivers an actual application notice and the independent applicant confirmation via Mailpit', async () => {
  const mailbox = process.env.MAILPIT_URL ?? 'http://localhost:18025';
  const address = `office-${randomUUID()}@example.org`;
  const applicant = `member-${randomUUID()}@example.org`;
  const inbox = async (email: string) => (await (await fetch(`${mailbox}/api/v1/search?query=to:${email}`)).json()).messages as { ID: string }[];
  await db.updateTable('app_user').set({ email: address }).where('id', '=', id).execute();
  setMailer(null);
  expect((await admin.put(path, { action: application, enabled: true })).status).toBe(200);
  expect((await admin.post('/application-forms', { title: 'Mitglied werden', slug: 'beitritt', consentText: 'Ich stimme zu.' })).status).toBe(201);
  const url = '/api/v1/public/forms/beitritt';
  const token = (await app.inject({ method: 'GET', url })).json().token;
  await new Promise((resolve) => setTimeout(resolve, 3100));
  const data = { firstName: 'Ada', lastName: 'Musterfrau', birthDate: '1990-05-01', email: applicant, street: 'Musterweg 1', postalCode: '12345', city: 'Musterstadt' };
  const submission = await app.inject({ method: 'POST', url: url + '/submit', payload: { token, data, consent: true } });
  expect(submission.statusCode, submission.body).toBe(201);
  expect(await inbox(applicant)).toHaveLength(1);
  expect(await inbox(address)).toHaveLength(0);
  await processQueue(db);
  const messages = await inbox(address);
  expect(messages).toHaveLength(1);
  const mail = await (await fetch(`${mailbox}/api/v1/message/${messages[0]!.ID}`)).json();
  expect(mail.Text).toContain('/antraege');
  expect(mail.HTML).not.toContain('Musterfrau');
  expect(mail.Text).not.toContain(applicant);
}, 20000);

it('respects the club pause and per-minute budget across worker ticks', async () => {
  await admin.put(path, { action: application, enabled: true });
  await db.updateTable('organization').set({ mail_paused_reason: 'offline', mail_per_minute: 1 }).where('id', '=', org).execute();
  await emit(application);
  await emit(application);
  expect(await processQueue(db)).toBe(0);
  await db.updateTable('organization').set({ mail_paused_reason: null }).where('id', '=', org).execute();
  expect(await processQueue(db)).toBe(1);
  expect(await processQueue(db)).toBe(0);
  expect(emails).toHaveLength(1);
});
