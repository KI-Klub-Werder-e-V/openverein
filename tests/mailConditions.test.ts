import { asOperator } from '../src/server/club.ts';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { formattedBody, renderMail } from '../src/server/mail/render.ts';
import { processQueue } from '../src/server/mail/worker.ts';
import { setMailer } from '../src/server/mail/transport.ts';
import { sendSystemMail } from '../src/server/mail/system.ts';
import { client, reset, setupClub, testApp } from './helpers.ts';

const ctx = await testApp();
afterAll(() => ctx.close());
const MAILPIT = process.env.MAILPIT_URL ?? 'http://localhost:18025';

let admin: ReturnType<typeof client>;
beforeEach(async () => {
  await reset(ctx.db);
  setMailer(null);
  await fetch(`${MAILPIT}/api/v1/messages`, { method: 'DELETE' });
  admin = client(ctx.app, { cookie: (await setupClub(ctx.app)).cookie });
});

const member = async (firstName: string, email: string | null, extra: Record<string, unknown> = {}) => (await admin.post('/members', { firstName, lastName: 'Test', email, joinDate: '2024-01-01', ...extra })).body;
const textOf = async (to: string) => {
  const found = (await (await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`)).json()).messages as { ID: string }[];
  expect(found, to).toHaveLength(1);
  return String((await (await fetch(`${MAILPIT}/api/v1/message/${found[0]!.ID}`)).json()).Text);
};

const body = 'Hallo {{vorname}},\n\nStimmt etwas nicht?\n{{#wenn portal_bank}}\nÄnder Deine Bankverbindung selbst: {{portal}}\n{{#sonst}}\nSchreib uns die neue Bankverbindung.\n{{/wenn}}\n\nViele Grüße';
const IN_PORTAL = 'Änder Deine Bankverbindung selbst';
const BY_MAIL = 'Schreib uns die neue Bankverbindung.';

describe('conditions in mail texts', () => {
  it('decides per recipient: club switch, group rules, and an address that cannot sign in', async () => {
    await member('Frei', 'frei@example.org');
    const blocked = await member('Gesperrt', 'gesperrt@example.org');
    const g = (await admin.post('/groups', { name: 'Ohne Bank', shortCode: 'OB' })).body.id;
    expect((await admin.patch(`/groups/${g}`, { portalOverrides: { bank: 'deny' } })).status).toBe(200);
    await admin.post('/group-memberships', { memberId: blocked.id, groupId: g, validFrom: '2024-01-01' });
    const gone = await member('Weg', 'weg@example.org', { joinDate: '2010-01-01' });
    await admin.post(`/members/${gone.id}/resign`, { noticeDate: '2020-01-01', exitDate: '2020-12-31' });

    const all = await admin.post('/messages', { subject: 'Bank', body, filter: { mode: 'all' } });
    expect(all.status, JSON.stringify(all.body)).toBe(201);
    await asOperator(() => processQueue(ctx.appDb, { baseUrl: 'https://verein.example' }));

    const free = await textOf('frei@example.org');
    expect(free).toContain(IN_PORTAL);
    expect(free).toContain('https://verein.example/portal/anmelden');
    expect(free).not.toContain(BY_MAIL);
    const no = await textOf('gesperrt@example.org');
    expect(no).toContain(BY_MAIL);
    expect(no).not.toContain(IN_PORTAL);
    expect(no).not.toMatch(/\n{3,}/);
    expect(no).not.toContain('{{');
  });

  it('follows the club switch, and a household payer without a membership of their own gets the club switch', async () => {
    const pia = await member('Pia', 'pia@example.org');
    const kai = await member('Kai', null);
    const piaPerson = (await ctx.db.selectFrom('member').select('person_id').where('id', '=', pia.id).executeTakeFirstOrThrow()).person_id;
    const hh = await admin.post('/households', { name: 'Test', payerPersonId: piaPerson });
    for (const m of [pia, kai]) await ctx.db.updateTable('member').set({ household_id: hh.body.id }).where('id', '=', m.id).execute();
    // Kai's group forbids bank changes: only the recipient counts, and Pia has no such rule.
    const g = (await admin.post('/groups', { name: 'Ohne Bank', shortCode: 'OB' })).body.id;
    await admin.patch(`/groups/${g}`, { portalOverrides: { bank: 'deny' } });
    await admin.post('/group-memberships', { memberId: kai.id, groupId: g, validFrom: '2024-01-01' });
    const preview = (memberId: string) => admin.post('/messages/preview', { subject: 'Bank', body, memberId });
    expect((await preview(pia.id)).body.body).toContain(IN_PORTAL);

    expect((await admin.patch('/organization', { portalFeatures: { bank: false } })).status).toBe(200);
    expect((await preview(pia.id)).body.body).toContain(BY_MAIL);
    // The sample recipient of a preview without a member meets the club's switches as well.
    expect((await admin.post('/messages/preview', { subject: 'Bank', body })).body.body).toContain(BY_MAIL);
    await admin.patch('/organization', { portalFeatures: { bank: true } });
    expect((await admin.post('/messages/preview', { subject: 'Bank', body })).body.body).toContain(IN_PORTAL);
  });

  it('works in formatted mail with marker paragraphs', async () => {
    await member('Html', 'html@example.org');
    const bodyHtml = '<p>Hallo {{vorname}}</p><p>{{#wenn portal_bank}}</p><p>Im Portal: <a href="{{portal}}">Zum Portal</a></p><p>{{#sonst}}</p><p>Schreib uns.</p><p>{{/wenn}}</p><p>Gruß</p>';
    const pv = await admin.post('/messages/preview', { subject: 'x', body: 'x', bodyHtml, memberId: (await admin.get('/members')).body.items[0].id });
    expect(pv.status, JSON.stringify(pv.body)).toBe(200);
    expect(pv.body.html).toContain('Im Portal:');
    expect(pv.body.html).toContain('href="http');
    expect(pv.body.html).not.toContain('Schreib uns');
    expect(pv.body.html).not.toContain('{{');
  });

  it('refuses broken conditions when saving a message or a template, and conditions in the subject', async () => {
    const bad = await admin.post('/messages', { subject: 'x', body: 'A {{#wenn portal_bank}} B', filter: { mode: 'all' } });
    expect(bad.status).toBe(400);
    expect(JSON.stringify(bad.body)).toContain('fehlt');
    const unknown = await admin.put('/mail-templates/invitation', { name: 'Zugang', subject: 'x', body: '{{#wenn gibtsnicht}}A{{/wenn}}' });
    expect(unknown.status).toBe(400);
    expect(JSON.stringify(unknown.body)).toContain('Unbekannte Bedingung');
    const subject = await admin.put('/mail-templates/invitation', { name: 'Zugang', subject: '{{#wenn portal}}x{{/wenn}}', body: 'ok' });
    expect(subject.status).toBe(400);
    expect(JSON.stringify(subject.body)).toContain('Betreff');
    const html = await admin.put('/mail-templates/invitation', { name: 'Zugang', subject: 'x', body: 'ok', bodyHtml: '<p>Hallo {{#wenn portal}}</p><p>Text{{/wenn}}</p>' });
    expect(html.status).toBe(400);
    const ok = await admin.put('/mail-templates/invitation', { name: 'Zugang', subject: 'x', body });
    expect(ok.status, JSON.stringify(ok.body)).toBe(200);
  });

  it('applies to system mails: a member in the portal gets the hint, an unknown address the "else" part', async () => {
    await member('System', 'system@example.org');
    await admin.put('/mail-templates/change_decided', { name: 'Änderung', subject: 'Änderung', body });
    const org = (await ctx.db.selectFrom('organization').select('id').executeTakeFirstOrThrow()).id;
    expect(await sendSystemMail(ctx.db, org, 'change_decided', 'system@example.org', { vorname: 'Eva' })).toBe(true);
    expect(await sendSystemMail(ctx.db, org, 'change_decided', 'fremd@example.org', { vorname: 'Fritz' })).toBe(true);
    expect(await textOf('system@example.org')).toContain(IN_PORTAL);
    const stranger = await textOf('fremd@example.org');
    expect(stranger).toContain(BY_MAIL);
    expect(stranger).not.toContain(IN_PORTAL);
  });
});

it('preserves block conditions between editable paragraphs in both branches', () => {
  const html = '<p>Hallo</p><p>{{#wenn portal}}</p><h2>Info</h2><p>{{#sonst}}</p>'
    + '<ul><li><p>Post</p></li></ul><p>{{/wenn}}</p><p>Gruß</p>';
  const saved = formattedBody.parse(html);
  expect(saved).toBe(html);
  expect(renderMail('', saved, {}, { portal: true }).html).toBe('<p>Hallo</p><h2>Info</h2><p>Gruß</p>');
  expect(renderMail('', saved, {}, {}).html).toBe('<p>Hallo</p><ul><li><p>Post</p></li></ul><p>Gruß</p>');
});
