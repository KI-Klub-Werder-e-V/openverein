import { afterAll, beforeEach, expect, it } from 'vitest';
import { checkConditions } from '../src/shared/mail.ts';
import { client, reset, setupClub, testApp } from './helpers.ts';

const ctx = await testApp();
afterAll(() => ctx.close());
let admin: ReturnType<typeof client>;
beforeEach(async () => {
  await reset(ctx.db);
  admin = client(ctx.app, { cookie: (await setupClub(ctx.app)).cookie });
});

it('a formatted "expense decided" text keeps the part that fits the member', async () => {
  const member = (await admin.post('/members', { firstName: 'Mia', lastName: 'Test', email: 'mia@example.org', joinDate: '2024-01-01' })).body;
  const org = await ctx.db.selectFrom('organization').select('id').executeTakeFirstOrThrow();
  const person = await ctx.db.selectFrom('member').select('person_id').where('id', '=', member.id).executeTakeFirstOrThrow();
  await ctx.db.insertInto('mail_template').values({ organization_id: org.id, key: 'expense_decided', name: 'Auslage', subject: 'Auslage', body: 'x', body_html: '<p>{{#wenn portal}}</p><p>IM PORTAL</p><p>{{#sonst}}</p><p>PER POST</p><p>{{/wenn}}</p>' } as never).execute();
  const file = await ctx.db.insertInto('file').values({ organization_id: org.id, sha256: 'a'.repeat(64), name: 'bon.pdf', mime_type: 'application/pdf', size_bytes: 1, purpose: 'receipt' } as never).returning('id').executeTakeFirstOrThrow();
  const { encrypt } = await import('../src/server/crypto.ts');
  const claim = await ctx.db.insertInto('expense_claim').values({ organization_id: org.id, member_id: member.id, person_id: person.person_id, purpose: 'Bälle', spent_on: '2026-12-01', amount_cents: 1000, account_holder: 'Mia Test', iban_encrypted: encrypt('DE02120300000000202051'), file_id: file.id } as never).returning('id').executeTakeFirstOrThrow();
  expect((await admin.post(`/expense-claims/${claim.id}/reject`, { reason: 'Kein Vereinszweck' })).status).toBeLessThan(300);
  const { body_html } = await ctx.db.selectFrom('message').select('body_html').orderBy('created_at', 'desc').executeTakeFirstOrThrow();
  expect(body_html).toContain('IM PORTAL');
  expect(body_html).not.toContain('PER POST');
});

it('refuses broken conditions in the invoice mail text and markers with a typo', async () => {
  expect((await admin.post('/invoices/send-mail', { invoiceIds: [], body: '{{#wenn portal}}x' })).status).toBe(400);
  for (const t of ['{{#wenn}}x', '{{#wenn Portal_Bank}}x{{/wenn}}', '{{#wenn portal-bank}}x{{/wenn}}', '{{#sonst foo}}']) expect(checkConditions(t), t).toContain('keine gültige Marke');
  expect(checkConditions('{{#wenn portal}}a{{#sonst}}b{{/wenn}} {{vorname}}')).toBeNull();
});
