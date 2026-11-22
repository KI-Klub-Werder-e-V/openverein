import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

test('roles: copy, rename and delete an own role (#141)', async ({ page }) => {
  await signIn(page);
  await page.goto('/einstellungen/rollen');
  const table = page.getByRole('table', { name: 'Rollen' });
  await table.getByRole('row', { name: /Trainer:in/ }).first().getByRole('button', { name: 'Kopieren' }).click();

  // The copy opens in the sheet and keeps the hidden fields of the original.
  let sheet = page.getByRole('dialog', { name: 'Trainer:in (Kopie)' });
  await expect(sheet.getByLabel('IBAN')).toBeChecked();
  await sheet.getByRole('button', { name: /Name bearbeiten/ }).click();
  await sheet.getByLabel('Name').fill('Jugendtrainer:in');
  await sheet.getByLabel('Name').press('Enter');
  sheet = page.getByRole('dialog', { name: 'Jugendtrainer:in' });
  await expect(sheet).toBeVisible();

  // Changing a right keeps the hidden fields.
  await sheet.getByLabel('Termine').selectOption('read');
  await expect(sheet.getByLabel('IBAN')).toBeChecked();

  await sheet.getByRole('button', { name: 'Rolle löschen …' }).click();
  await sheet.getByRole('button', { name: 'Löschen', exact: true }).click();
  await expect(sheet).toBeHidden();
  await expect(table.getByText('Jugendtrainer:in')).toHaveCount(0);
});
