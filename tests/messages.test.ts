import { asOperator } from '../src/server/club.ts';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { processQueue } from '../src/server/mail/worker.ts';
import { setMailer } from '../src/server/mail/transport.ts';
import { client, reset, setupClub, testApp, userWithRole } from './helpers.ts';

const ctx = await testApp();
afterAll(() => ctx.close());
const MAILPIT = process.env.MAILPIT_URL ?? 'http://localhost:18025';

let admin: ReturnType<typeof client>;
let adminCookie: string;
beforeEach(async () => {
  await reset(ctx.db);
  setMailer(null);
  await fetch(`${MAILPIT}/api/v1/messages`, { method: 'DELETE' });
  adminCookie = (await setupClub(ctx.app)).cookie;
  admin = client(ctx.app, { cookie: adminCookie });
});

const member = async (lastName: string, email: string | null, extra: Record<string, unknown> = {}) => (await admin.post('/members', { firstName: 'Eva', lastName, email, joinDate: '2024-01-01', ...extra })).body.id as string;
const inbox = async (to: string) => (await (await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`)).json()).messages as { ID: string; Subject: string; Attachments: number }[];

describe('messages', () => {
  it('excludes members without address or not current, fills placeholders and logs deliveries', async () => {
    await member('Post', 'eva.post@example.org');
    await member('Ohne', null);
    const gone = await member('Weg', 'weg@example.org', { joinDate: '2010-01-01' });
    await admin.post(`/members/${gone}/resign`, { noticeDate: '2020-01-01', exitDate: '2020-12-31' });
    const r = (await admin.post('/messages/recipients', { filter: { mode: 'all' } })).body;
    expect(r.recipients.map((x: { email: string }) => x.email)).toEqual(['eva.post@example.org']);
    expect(r.excluded.map((x: { reason: string }) => x.reason).sort()).toEqual(['kein aktuelles Mitglied', 'keine E-Mail-Adresse']);

    const sent = await admin.post('/messages', { subject: 'Hallo {{vorname}}', body: 'Liebe {{vorname}} {{nachname}},\n\nbis Samstag!\n{{verein}}', filter: { mode: 'all' } });
    expect(sent.status, JSON.stringify(sent.body)).toBe(201);
    expect(await asOperator(() => processQueue(ctx.appDb))).toBe(1);
    const mails = await inbox('eva.post@example.org');
    expect(mails[0]!.Subject).toBe('Hallo Eva');
    const detail = (await admin.get(`/messages/${sent.body.id}`)).body;
    expect(detail).toMatchObject({ status: 'sent', counts: { total: 1, sent: 1 } });
    const events = await ctx.db.selectFrom('audit_event').select('diff').where('action', '=', 'message.sent').executeTakeFirstOrThrow();
    expect(JSON.stringify(events.diff)).not.toContain('example.org');
  });

  it('newsletters carry an unsubscribe link that stops newsletters but not club notices', async () => {
    await member('Abo', 'abo@example.org');
    const nl = await admin.post('/messages', { subject: 'Rundschreiben', body: 'Neuigkeiten', category: 'newsletter', filter: { mode: 'all' } });
    await asOperator(() => processQueue(ctx.appDb, { baseUrl: 'https://verein.example' }));
    const msg = await (await fetch(`${MAILPIT}/api/v1/message/${(await inbox('abo@example.org'))[0]!.ID}`)).json();
    const token = String(msg.Text).match(/abmelden#([^\s]+)/)![1]!;
    expect(msg.Text).not.toContain('List-Unsubscribe'); // header, not body
    const oneClick = await ctx.app.inject({ method: 'POST', url: `/api/v1/unsubscribe/${token}`, headers: { 'content-type': 'application/x-www-form-urlencoded', origin: 'https://mail.example' }, payload: 'List-Unsubscribe=One-Click' });
    expect(oneClick.statusCode, oneClick.body).toBe(200);
    expect((await ctx.app.inject({ method: 'POST', url: '/api/v1/unsubscribe', payload: { token } })).statusCode).toBe(200);
    expect((await ctx.app.inject({ method: 'POST', url: '/api/v1/unsubscribe', payload: { token: token.slice(0, -2) + 'xx' } })).statusCode).toBe(400);
    expect((await admin.post('/messages/recipients', { filter: { mode: 'all' }, category: 'newsletter' })).body.recipients).toHaveLength(0);
    expect((await admin.post('/messages/recipients', { filter: { mode: 'all' }, category: 'notice' })).body.recipients).toHaveLength(1);
    void nl;
  });

  it('marks hard bounces and suppresses the address; retries temporary failures; pauses on setup errors', async () => {
    await member('Bounce', 'nobody@example.org');
    let calls = 0;
    setMailer({ sendMail: async () => { calls++; throw Object.assign(new Error('550 mailbox unavailable'), { responseCode: 550, code: 'EENVELOPE', rejected: ['nobody@example.org'] }); } } as never);
    const m = await admin.post('/messages', { subject: 'X', body: 'Y', filter: { mode: 'all' } });
    await asOperator(() => processQueue(ctx.appDb));
    expect((await admin.get(`/messages/${m.body.id}`)).body.deliveries[0].status).toBe('bounced');
    expect((await admin.post('/messages/recipients', { filter: { mode: 'all' } })).body.excluded[0].reason).toContain('gesperrt');
    expect(calls).toBe(1);

    await member('Temp', 'temp@example.org');
    setMailer({ sendMail: async () => { throw Object.assign(new Error('421 try later'), { responseCode: 421 }); } } as never);
    const t = await admin.post('/messages', { subject: 'X', body: 'Y', filter: { mode: 'members', memberIds: [(await admin.get('/members?q=temp')).body.items[0].id] } });
    await asOperator(() => processQueue(ctx.appDb));
    expect((await admin.get(`/messages/${t.body.id}`)).body.deliveries[0].status).toBe('queued');
    expect(await asOperator(() => processQueue(ctx.appDb))).toBe(0); // backoff: not due yet

    // A wrong SMTP password pauses the queue instead of blocking every address.
    await ctx.db.updateTable('delivery').set({ next_attempt_at: new Date(0) }).execute();
    setMailer({ sendMail: async () => { throw Object.assign(new Error('535 auth failed'), { responseCode: 535, code: 'EAUTH' }); } } as never);
    await asOperator(() => processQueue(ctx.appDb));
    expect((await admin.get('/organization')).body.mailPausedReason).toContain('535');
    expect((await admin.get(`/messages/${t.body.id}`)).body.deliveries[0].status).toBe('queued');
    expect((await admin.post('/messages/recipients', { filter: { mode: 'all' } })).body.recipients).toHaveLength(1);
    expect(await asOperator(() => processQueue(ctx.appDb))).toBe(0);
    await admin.post('/mail/resume', {});
    expect((await admin.get('/organization')).body.mailPausedReason).toBeNull();
  });

  it('gives up a delivery that keeps failing before the SMTP call after the last attempt', async () => {
    const id = await member('Kaputt', 'kaputt@example.org');
    const draft = (await admin.post('/invoices', { memberId: id, lines: [{ text: 'Beitrag', unitCents: 4200 }] })).body;
    const m = await admin.post('/messages', { subject: 'X', body: 'Y', filter: { mode: 'members', memberIds: [id] } });
    // A draft has no PDF: building the attachment throws before anything is sent, on the third and last attempt.
    await ctx.db.updateTable('delivery').set({ invoice_id: draft.id, attempts: 2 }).execute();
    await asOperator(() => processQueue(ctx.appDb));
    const detail = (await admin.get(`/messages/${m.body.id}`)).body;
    expect(detail.deliveries[0].status).toBe('failed');
    expect(detail.status).toBe('sent');
  });

  it('sends invoices with their PDF and lists letter recipients for printing', async () => {
    await admin.patch('/organization', { street: 'Weg 1', postalCode: '12345', city: 'Musterstadt' });
    const a = await member('Mail', 'rechnung@example.org');
    const b = await member('Brief', 'brief@example.org', { preferredChannel: 'letter' });
    const ids: string[] = [];
    for (const m of [a, b]) {
      const d = await admin.post('/invoices', { memberId: m, lines: [{ text: 'Beitrag', unitCents: 4200 }] });
      await admin.post(`/invoices/${d.body.id}/issue`, {});
      ids.push(d.body.id);
    }
    const res = await admin.post('/invoices/send-mail', { invoiceIds: ids });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    expect((await admin.post('/invoices/send-mail', { invoiceIds: ids })).body).toMatchObject({ sent: 0, alreadySent: 1 });
    expect(res.body.toPrint).toHaveLength(1);
    expect(res.body.toPrint[0].reason).toBe('bevorzugt Brief');
    await asOperator(() => processQueue(ctx.appDb));
    const mails = await inbox('rechnung@example.org');
    expect(mails[0]!.Subject).toMatch(/^Deine Rechnung R-\d{4}-00001$/);
    expect(mails[0]!.Attachments).toBe(1);

    // The letters as one PDF: merged stored PDFs, each letter padded to an even page count for duplex.
    const letters = await ctx.app.inject({ method: 'POST', url: '/api/v1/invoices/letters.pdf', headers: { cookie: adminCookie, 'content-type': 'application/json' }, payload: { invoiceIds: [res.body.toPrint[0].invoiceId, ids[0]] } });
    expect(letters.statusCode, letters.body.slice(0, 300)).toBe(200);
    const { PDFDocument } = await import('pdf-lib');
    const merged = await PDFDocument.load(letters.rawPayload);
    expect(merged.getPageCount() % 2).toBe(0);
    expect(merged.getPageCount()).toBeGreaterThanOrEqual(4);
  });

  it('mails invitations to new users', async () => {
    const roles = (await admin.get('/roles')).body;
    const res = await admin.post('/users', { name: 'Kai Kasse', email: 'kai@example.org', grants: [{ roleId: roles[1].id }] });
    expect(res.body.mailed).toBe(true);
    expect((await inbox('kai@example.org'))[0]!.Subject).toContain('Dein Zugang');
  });

  it('offers a {{portal}} placeholder for the sign-in link (preview, bulk and system mails)', async () => {
    const id = await member('Portal', 'portal@example.org');
    // Preview resolves the link from the installation's public URL.
    const pv = await admin.post('/messages/preview', { subject: 'Hallo', body: 'Portal: {{portal}}', memberId: id });
    expect(pv.status, JSON.stringify(pv.body)).toBe(200);
    expect(pv.body.body).toContain('/portal/anmelden');
    // Bulk mails fill it from the worker's base URL.
    await admin.post('/messages', { subject: 'Anmeldung', body: 'Melde Dich an: {{portal}}', filter: { mode: 'all' } });
    await asOperator(() => processQueue(ctx.appDb, { baseUrl: 'https://verein.example' }));
    const bulk = await (await fetch(`${MAILPIT}/api/v1/message/${(await inbox('portal@example.org'))[0]!.ID}`)).json();
    expect(String(bulk.Text)).toContain('https://verein.example/portal/anmelden');
    // System mails (here the invitation) fill it too.
    await admin.put('/mail-templates/invitation', { name: 'Zugang', subject: 'Dein Zugang', body: 'Portal: {{portal}}' });
    await admin.post('/users', { name: 'Kai Kasse', email: 'kai@example.org', grants: [{ roleId: (await admin.get('/roles')).body[1].id }] });
    const sys = await (await fetch(`${MAILPIT}/api/v1/message/${(await inbox('kai@example.org'))[0]!.ID}`)).json();
    expect(String(sys.Text)).toContain('/portal/anmelden');
  });

  it('uses edited system texts, sends dunning only for open invoices, and lets admins block and unblock addresses', async () => {
    await admin.patch('/organization', { street: 'Weg 1', postalCode: '12345', city: 'Musterstadt' });
    expect((await admin.put('/mail-templates/dunning', { name: 'x', subject: 'Erinnerung {{rechnungsnummer}}: {{offen}} offen', body: 'Hallo {{vorname}}' })).status).toBe(200);
    const a = await member('Offen', 'offen@example.org');
    const d = await admin.post('/invoices', { memberId: a, lines: [{ text: 'Beitrag', unitCents: 3000 }] });
    await admin.post(`/invoices/${d.body.id}/issue`, {});
    const paid = await admin.post('/invoices', { memberId: a, lines: [{ text: 'Kurs', unitCents: 1000 }] });
    await admin.post(`/invoices/${paid.body.id}/issue`, {});
    await admin.post(`/invoices/${paid.body.id}/payments`, { amountCents: 1000, method: 'cash', bookedOn: '2026-01-02' });
    const res = await admin.post('/invoices/send-mail', { invoiceIds: [d.body.id, paid.body.id], template: 'dunning' });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    expect(res.body.sent).toBe(1);
    await asOperator(() => processQueue(ctx.appDb));
    expect((await inbox('offen@example.org'))[0]!.Subject).toMatch(/^Erinnerung R-\d{4}-00001: 30,00\s€ offen$/);

    const del = (await admin.get(`/messages/${res.body.messages[0].id}`)).body.deliveries[0];
    expect((await admin.post(`/deliveries/${del.id}/bounce`, {})).status).toBe(200);
    expect((await admin.post('/messages/recipients', { filter: { mode: 'all' } })).body.recipients).toHaveLength(0);
    expect((await admin.post('/mail/unblock', { email: 'OFFEN@example.org' })).body.removed).toBe(true);
    expect((await admin.post('/messages/recipients', { filter: { mode: 'all' } })).body.recipients).toHaveLength(1);

    const list = (await admin.get('/mail-templates')).body as { id: string; custom: boolean }[];
    expect(list.find((t) => t.id === 'dunning')!.custom).toBe(true);
    expect((await admin.del('/mail-templates/dunning')).status).toBe(204);
  });

  it('sends each dunning level once by e-mail: the same level is left out, the next one goes out', async () => {
    await admin.patch('/organization', { street: 'Weg 1', postalCode: '12345', city: 'Musterstadt' });
    const m = await member('Stufen', 'stufen@example.org');
    const d = await admin.post('/invoices', { memberId: m, lines: [{ text: 'Beitrag', unitCents: 3000 }] });
    await admin.post(`/invoices/${d.body.id}/issue`, { issueDate: '2026-01-01' });
    const dun = () => admin.post('/invoices/send-mail', { invoiceIds: [d.body.id], template: 'dunning' });
    expect((await admin.post(`/invoices/${d.body.id}/dunning`, { level: 1 })).status).toBe(200);
    expect((await dun()).body.sent).toBe(1);
    expect((await dun()).body).toMatchObject({ sent: 0, alreadySent: 1 });
    const mails: { subject: string }[] = [];
    setMailer({ sendMail: async (x: { subject: string }) => { mails.push(x); return {}; } } as never);
    await asOperator(() => processQueue(ctx.appDb));
    expect((await admin.post(`/invoices/${d.body.id}/dunning`, { level: 2 })).status).toBe(200);
    expect((await dun()).body).toMatchObject({ sent: 1, alreadySent: 0 });
    expect((await dun()).body).toMatchObject({ sent: 0, alreadySent: 1 });
    // A mail still waiting blocks the next level: it goes out with the latest level, once (Codex review of #196).
    expect((await admin.post(`/invoices/${d.body.id}/dunning`, { level: 3 })).status).toBe(200);
    expect((await dun()).body).toMatchObject({ sent: 0, alreadySent: 1 });
    await asOperator(() => processQueue(ctx.appDb));
    expect(mails).toHaveLength(2);
    // Sent with level 3, it now counts for level 3.
    expect((await dun()).body).toMatchObject({ sent: 0, alreadySent: 1 });
    // Plain invoice mails are not affected by dunning mails.
    expect((await admin.post('/invoices/send-mail', { invoiceIds: [d.body.id] })).body.sent).toBe(1);
  });

  it('Codex review #7: one invoice mailing at a time, and no mail to an address corrected after queueing', async () => {
    await admin.patch('/organization', { street: 'Weg 1', postalCode: '12345', city: 'Musterstadt' });
    const m = await member('Doppelt', 'doppelt@example.org');
    const d = await admin.post('/invoices', { memberId: m, lines: [{ text: 'Beitrag', unitCents: 4200 }] });
    await admin.post(`/invoices/${d.body.id}/issue`, {});
    const both = await Promise.all([admin.post('/invoices/send-mail', { invoiceIds: [d.body.id] }), admin.post('/invoices/send-mail', { invoiceIds: [d.body.id] })]);
    expect(both.map((r) => r.body.sent).sort()).toEqual([0, 1]);
    // The address is corrected before the queue runs: the old one gets nothing.
    await admin.patch(`/members/${m}`, { email: 'richtig@example.org' });
    await asOperator(() => processQueue(ctx.appDb));
    expect(await inbox('doppelt@example.org')).toHaveLength(0);
    const del = await ctx.db.selectFrom('delivery').select(['status', 'error']).where('invoice_id', '=', d.body.id).executeTakeFirstOrThrow();
    expect(del).toMatchObject({ status: 'skipped', error: 'Adresse inzwischen geändert' });
  });
});

it('renders sanitized, personalized HTML and plain text in preview and both mail paths', async () => {
  const { sendSystemMail } = await import('../src/server/mail/system.ts');
  const id = await member('Beispiel', 'rich@example.org');
  const content = { subject: 'Vereinspost', body: 'Fallback', bodyHtml: '<h2>Einladung</h2><p><strong>{{vorname}}</strong></p><ol><li>Training</li></ol><p><a href="https://example.org/">Termine</a></p>' };
  const draft = await admin.post('/messages/preview', { ...content, memberId: id });
  expect(draft.body.html).toContain('<strong>Eva</strong>');
  const m = await admin.post('/messages', { ...content, filter: { mode: 'members', memberIds: [id] } });
  expect(m.status, JSON.stringify(m.body)).toBe(201);
  expect(m.body.body).toContain('Training');
  expect(await asOperator(() => processQueue(ctx.appDb))).toBe(1);
  const stored = await admin.put('/mail-templates/application_received', { ...content, name: 'Eingang' });
  expect(stored.status).toBe(200);
  expect(stored.body.bodyHtml).toContain('<ol>');
  const org = await ctx.db.selectFrom('organization').select('id').executeTakeFirstOrThrow();
  expect(await sendSystemMail(ctx.db, org.id, 'application_received', 'system@example.org', { vorname: '<Beispiel>' })).toBe(true);
  for (const [email, name] of [['rich@example.org', 'Eva'], ['system@example.org', '&lt;Beispiel&gt;']] as const) {
    const [item] = await inbox(email);
    const mail = await (await fetch(`${MAILPIT}/api/v1/message/${item!.ID}`)).json();
    expect(mail.HTML).toContain('<strong>' + name + '</strong>');
    expect(mail.HTML).toContain('<ol>');
    expect(mail.Text).toContain('Training');
    expect(mail.Text).toContain('https://example.org/');
    if (email === 'rich@example.org') expect(mail.HTML.trim()).toBe(draft.body.html);
  }
  expect((await admin.put('/mail-templates/application_received', { name: 'Standard', subject: 'Text', body: 'Hallo <Verein> {{vorname}}' })).body)
    .toMatchObject({ body: 'Hallo <Verein> {{vorname}}', bodyHtml: null });
});

it('limits stored mail markup to the supported elements, attributes and absolute links', async () => {
  const bodyHtml = '<section><p style="color:red" class="other"><em>Hallo</em> <a href="/extern">Info</a><img src="https://example.org/bild"></p></section>';
  const template = await admin.post('/mail-templates', { name: 'Sicher', subject: 'Probe', body: 'Hallo', bodyHtml });
  expect(template.body.bodyHtml).toBe('<p><em>Hallo</em> <a>Info</a></p>');
  expect((await admin.post('/mail-templates', { name: 'Leer', subject: 'Probe', body: 'leer', bodyHtml: '<p></p>' })).status).toBe(400);
});

it('links stored URL placeholders in sentences, headings and custom link labels', async () => {
  const subject = 'Portal';
  const content = { name: 'Eingang', subject, body: 'Portal',
    bodyHtml: '<p>Zum Portal: <span data-mail-field="">{{portal}}</span>.</p><h2>{{link}}</h2><p><a href="{{portal}}">Mitgliederportal öffnen</a></p><p><a href="https://example.org/"><strong>{{portal}}</strong></a></p>',
  };
  const saved = await admin.put('/mail-templates/application_received', content);
  expect(saved.status).toBe(200);
  expect(saved.body.bodyHtml).toContain('href="{{portal}}"');
  const draft = await admin.post('/messages/preview', { subject, body: saved.body.body, bodyHtml: saved.body.bodyHtml });
  expect(draft.status).toBe(200);
  expect(draft.body.html).toBe('<p>Zum Portal: <a href="https://example.org/portal">https://example.org/portal</a>.</p><h2><a href="https://example.org/">https://example.org/</a></h2><p><a href="https://example.org/portal">Mitgliederportal öffnen</a><br /><a href="https://example.org/"><strong>https://example.org/portal</strong></a></p>');
  const { sendSystemMail } = await import('../src/server/mail/system.ts');
  const org = await ctx.db.selectFrom('organization').select('id').executeTakeFirstOrThrow();
  expect(await sendSystemMail(ctx.db, org.id, 'application_received', 'portal@example.org', { portal: 'https://example.org/portal', link: 'https://example.org/' })).toBe(true);
  const [item] = await inbox('portal@example.org');
  const mail = await (await fetch(`${MAILPIT}/api/v1/message/${item!.ID}`)).json();
  expect(mail.HTML.trim()).toBe(draft.body.html);
  expect(mail.Text).toContain('Mitgliederportal öffnen');
});

it('requires communication write access for a personalized preview', async () => {
  const memberId = await member('Beispiel', null);
  const keys = Object.keys(((await admin.get('/roles')).body as { permissions: Record<string, string> }[])[0]!.permissions);
  for (const [name, permissions, exampleStatus] of [
    ['Post lesen', { communication: 'read' }, 403],
    ['Vorlagen pflegen', { settings: 'write', communication: 'read' }, 200],
  ] as const) {
    const role = await admin.post('/roles', { name, permissions: { ...Object.fromEntries(keys.map((key) => [key, 'none'])), ...permissions } });
    expect(role.status).toBe(201);
    const actor = client(ctx.app, { cookie: await userWithRole(ctx.app, adminCookie, name) });
    const data = { subject: 'Hallo', body: 'Hallo {{vorname}}' };
    expect((await actor.post('/messages/preview', data)).status).toBe(exampleStatus);
    expect((await actor.post('/messages/preview', { ...data, memberId })).status).toBe(403);
  }
});

it('keeps editor lines and empty paragraphs identical in preview and delivered mail', async () => {
  const id = await member('Zeilen', 'zeilen@example.org');
  const content = {
    subject: 'Zeilenprobe', body: 'Fallback',
    bodyHtml: '<p>Hallo <strong>{{vorname}}</strong>,</p><p>wie geht es dir?</p><p>Viele Grüße<br />{{verein}}'
      + '</p><p></p><p><em>Neuer Absatz</em></p><p></p><p></p><p>Ende</p>'
      + '<ul><li><p><a href="https://example.org/">Termine</a></p></li><li><p>Training</p></li></ul>',
  };
  const draft = await admin.post('/messages/preview', { ...content, memberId: id });
  expect(draft.body.html).toContain('<p>Hallo <strong>Eva</strong>,<br />wie geht es dir?<br />Viele Grüße<br />TSV Musterstadt 1890 e.V.<br /><br /><em>Neuer Absatz</em><br /><br /><br />Ende</p>');
  expect(draft.body.html).toContain('<ul><li><p><a href="https://example.org/">Termine</a></p></li><li><p>Training</p></li></ul>');
  expect(draft.body.body).toContain('Hallo Eva,\nwie geht es dir?\nViele Grüße\nTSV Musterstadt 1890 e.V.\n\nNeuer Absatz\n\n\nEnde');
  const sent = await admin.post('/messages', { ...content, filter: { mode: 'members', memberIds: [id] } });
  expect(sent.status).toBe(201);
  expect(await asOperator(() => processQueue(ctx.appDb))).toBe(1);
  const [item] = await inbox('zeilen@example.org');
  const mail = await (await fetch(`${MAILPIT}/api/v1/message/${item!.ID}`)).json();
  expect(mail.HTML.trim()).toBe(draft.body.html);
  expect(mail.Text.replaceAll('\r\n', '\n').trim()).toBe(draft.body.body);
});
