import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

test('bulk: select the filtered members, see what changes per member, add them to a group', async ({ page }) => {
  await signIn(page);
  const headers = () => ({ 'idempotency-key': randomUUID() });
  await page.request.post('/api/v1/groups', { headers: headers(), data: { name: 'Lauftreff', shortCode: 'LT', kind: 'segment' } });
  for (const lastName of ['Sammel', 'Sammelt']) await page.request.post('/api/v1/members', { headers: headers(), data: { firstName: 'Sina', lastName, joinDate: '2025-01-01' } });

  await page.goto('/mitglieder?q=Sammel');
  await expect(page.getByRole('table', { name: 'Mitglieder' })).toContainText('Sammelt, Sina');
  await page.getByRole('checkbox', { name: 'Alle sichtbaren auswählen' }).check();
  const bar = page.getByRole('toolbar', { name: 'Auswahl' });
  await expect(bar).toContainText('2 ausgewählt');
  await bar.getByRole('button', { name: 'Gruppe' }).click();
  const sheet = page.getByRole('dialog', { name: '2 Mitglieder ändern' });
  await sheet.getByLabel('Gruppe', { exact: true }).selectOption({ label: 'Lauftreff' });
  const effects = sheet.getByRole('region', { name: 'Das ändert sich' });
  await expect(effects).toContainText('Sammel, Sina');
  await expect(effects).toContainText('nicht in Lauftreff');
  // One member deselected: only the other one changes.
  await sheet.getByRole('checkbox', { name: 'Sammelt, Sina ändern' }).uncheck();
  await sheet.getByRole('button', { name: '1 Mitglied ändern' }).click();
  await expect(page.getByRole('status').filter({ hasText: '1 Mitglied geändert' })).toBeVisible();
});

test('bulk: change the payment method and undo it', async ({ page }) => {
  await signIn(page);
  const headers = () => ({ 'idempotency-key': randomUUID() });
  await page.request.post('/api/v1/members', { headers: headers(), data: { firstName: 'Zora', lastName: 'Zahlweise', joinDate: '2025-01-01' } });
  await page.goto('/mitglieder?q=Zahlweise');
  await page.getByRole('checkbox', { name: 'Zahlweise, Zora auswählen' }).check();
  await page.getByRole('toolbar', { name: 'Auswahl' }).getByRole('button', { name: 'Zahlweise ändern' }).click();
  const sheet = page.getByRole('dialog', { name: '1 Mitglied ändern' });
  await sheet.getByRole('button', { name: 'Bar' }).click();
  await expect(sheet.getByRole('region', { name: 'Das ändert sich' })).toContainText('Bar');
  await sheet.getByRole('button', { name: '1 Mitglied ändern' }).click();
  const done = page.getByRole('status').filter({ hasText: '1 Mitglied geändert' });
  await expect(done).toBeVisible();
  await done.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Zurückgenommen.' })).toBeVisible();
});
