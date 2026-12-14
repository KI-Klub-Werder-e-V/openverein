import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

test('Führungszeugnis-Brief: Schreiben für eine Person und für viele, Wortlaut ändern und zurücksetzen', async ({ page }) => {
  await signIn(page);
  const h = () => ({ 'idempotency-key': randomUUID() });
  const code = `B${Date.now().toString(36).slice(-6)}`;
  const g = await (await page.request.post('/api/v1/groups', { headers: h(), data: { name: `Zeltlager ${code}`, shortCode: code, requiresPoliceCheck: true } })).json();
  const m = await (await page.request.post('/api/v1/members', { headers: h(), data: { firstName: 'Bea', lastName: `Betreuerin${code}`, joinDate: '2024-01-01', birthDate: '1988-09-02', street: 'Seeweg 3', postalCode: '14542', city: 'Werder' } })).json();
  await page.request.post('/api/v1/group-memberships', { headers: h(), data: { memberId: m.id, groupId: g.id, validFrom: '2024-01-01' } });

  // From the member: the activity is suggested from the group, the PDF comes down.
  await page.goto(`/mitglieder/${m.id}`);
  await page.getByRole('button', { name: 'Bestätigungsschreiben' }).click();
  const form = page.getByRole('form', { name: 'Bestätigungsschreiben' });
  await expect(form).toContainText('§ 30a Abs. 2 BZRG');
  await expect(form.getByLabel('Tätigkeit')).toHaveValue(`Mitarbeit in der Gruppe Zeltlager ${code}`);
  await form.getByLabel('Tätigkeit').fill('Betreuung im Sommerzeltlager');
  const single = page.waitForEvent('download');
  await form.getByRole('button', { name: 'Schreiben erstellen' }).click();
  expect((await single).suggestedFilename()).toBe('Bestaetigung-Fuehrungszeugnis.pdf');

  // From the list: one PDF for everyone who is missing one.
  await page.goto('/fuehrungszeugnisse?status=missing');
  const bulk = page.getByRole('button', { name: /^Bestätigungsschreiben \(\d+\)$/ });
  await expect(bulk).toBeVisible();
  const many = page.waitForEvent('download');
  await bulk.click();
  expect((await many).suggestedFilename()).toMatch(/^Bestaetigungen-Fuehrungszeugnis-\d{4}-\d{2}-\d{2}\.pdf$/);

  // The wording: the club may rewrite it, and is told what it is throwing away.
  await page.getByRole('button', { name: 'Text des Schreibens' }).click();
  const sheet = page.getByRole('dialog', { name: 'Text des Bestätigungsschreibens' });
  const text = sheet.getByLabel('Text');
  await expect(text).toHaveValue(/§ 30a Abs. 2 BZRG/);
  await text.fill('Wir bestätigen die Tätigkeit von {{name}}.');
  await expect(sheet).toContainText('Aufforderung nach § 30a Abs. 2 BZRG fehlt');
  await expect(sheet).toContainText('Vorbemerkung 1.1.3 des Kostenverzeichnisses fehlt');
  await expect(sheet).toContainText('{{taetigkeit}} fehlt');
  await sheet.getByRole('button', { name: 'Speichern' }).click();

  await page.getByRole('button', { name: 'Text des Schreibens' }).click();
  await expect(sheet.getByLabel('Text')).toHaveValue('Wir bestätigen die Tätigkeit von {{name}}.');
  await sheet.getByRole('button', { name: 'Auf Standard zurücksetzen' }).click();
  await page.getByRole('button', { name: 'Text des Schreibens' }).click();
  await expect(sheet.getByLabel('Text')).toHaveValue(/Vorbemerkung 1.1.3/);
  await expect(sheet.getByRole('button', { name: 'Auf Standard zurücksetzen' })).toHaveCount(0);
});
