import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

test('roles: the built-in role Vorstand ships with the club and is read-only (#233)', async ({ page }) => {
  await signIn(page);

  // The tray shows up only once the job list has arrived; clearing it before that finds no row to click.
  const jobs = page.waitForResponse((r) => r.url().endsWith('/api/v1/jobs'));
  await page.goto('/einstellungen/rollen');
  await jobs;

  const tray = page.getByRole('complementary', { name: 'Hintergrundaufgaben' });
  for (const hide of await tray.getByRole('button', { name: /ausblenden$/ }).all()) await hide.click();
  await expect(tray).toBeHidden();

  // The role sits in the list with the other built-in roles, marked as built in.
  const table = page.getByRole('table', { name: 'Rollen' });
  const row = table.getByRole('row', { name: /^Vorstand\b/ }).first();
  await expect(row).toBeVisible();
  await expect(row.getByText('eingebaut')).toBeVisible();

  // Opening it shows the read-only sheet with the hidden fields ticked; nothing is copied or changed.
  await row.click();
  const sheet = page.getByRole('dialog', { name: 'Vorstand' });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText('Eingebaute Rolle, nur lesbar.')).toBeVisible();
  await expect(sheet.getByLabel('IBAN')).toBeChecked();
  await expect(sheet.getByLabel('Notizen')).toBeChecked();
  await expect(sheet.getByRole('button', { name: 'Rolle löschen …' })).toHaveCount(0);
});
