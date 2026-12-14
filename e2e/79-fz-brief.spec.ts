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

test('Führungszeugnis-Brief: Unterschrift auf dem Schirm zeichnen und wieder entfernen', async ({ page }) => {
  await signIn(page);
  const h = () => ({ 'idempotency-key': randomUUID() });
  const code = `U${Date.now().toString(36).slice(-6)}`;
  const g = await (await page.request.post('/api/v1/groups', { headers: h(), data: { name: `Hütte ${code}`, shortCode: code, requiresPoliceCheck: true } })).json();
  const m = await (await page.request.post('/api/v1/members', { headers: h(), data: { firstName: 'Udo', lastName: `Unterschrift${code}`, joinDate: '2024-01-01', birthDate: '1979-04-11', street: 'Bergweg 9', postalCode: '14548', city: 'Schwielowsee' } })).json();
  await page.request.post('/api/v1/group-memberships', { headers: h(), data: { memberId: m.id, groupId: g.id, validFrom: '2024-01-01' } });

  await page.goto('/einstellungen');
  await expect(page.getByRole('heading', { name: 'Verein' })).toBeVisible();
  await page.getByRole('button', { name: 'Zeichnen' }).click();
  // Sign the way a person would: press, draw a line, let go. The pad reports the PNG on release.
  const pad = page.locator('canvas');
  const box = (await pad.boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + box.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(box.x + 20 + i * ((box.width - 40) / 8), box.y + box.height / 2 + (i % 2 ? -14 : 14));
  await page.mouse.up();
  // A second stroke, because a signature is rarely one: the pad must still be open and keep what is there.
  await page.mouse.move(box.x + 40, box.y + box.height - 20);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 60, box.y + box.height - 24);
  await page.mouse.up();
  await expect(page.getByRole('img', { name: 'Hinterlegte Unterschrift' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Übernehmen' }).click();
  await expect(page.getByRole('img', { name: 'Hinterlegte Unterschrift' })).toBeVisible();

  // The letter now offers to use it, and still comes down when it is not wanted.
  await page.goto(`/mitglieder/${m.id}`);
  await page.getByRole('button', { name: 'Bestätigungsschreiben' }).click();
  const form = page.getByRole('form', { name: 'Bestätigungsschreiben' });
  const use = form.getByLabel('Hinterlegte Unterschrift einsetzen');
  await expect(use).toBeChecked();
  await use.uncheck();
  const dl = page.waitForEvent('download');
  await form.getByRole('button', { name: 'Schreiben erstellen' }).click();
  expect((await dl).suggestedFilename()).toBe('Bestaetigung-Fuehrungszeugnis.pdf');

  await page.goto('/einstellungen');
  await page.getByRole('button', { name: 'Entfernen' }).click();
  await expect(page.getByRole('img', { name: 'Hinterlegte Unterschrift' })).toHaveCount(0);
});
