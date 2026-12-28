import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

test('persönliche Benachrichtigungen bleiben nach Pause und Neuladen erhalten', async ({ page }) => {
  await signIn(page);
  await page.goto('/einstellungen/sicherheit');
  await page.getByRole('link', { name: 'Benachrichtigungen', exact: true }).click();
  const notice = page.getByLabel('Neuer Mitgliedsantrag');
  const pause = page.getByLabel('Alle persönlichen Benachrichtigungen pausieren');
  await expect(notice).not.toBeChecked();
  await notice.click();
  await expect(notice).toBeChecked();
  await pause.click();
  await expect(pause).toBeChecked();
  await page.reload();
  await expect(pause).toBeChecked();
  await expect(notice).toBeChecked();
  await expect(page.getByLabel('Kündigungswunsch aus dem Mitgliederportal')).not.toBeChecked();
  await pause.click();
  await expect(pause).not.toBeChecked();
  await notice.click();
  await expect(notice).not.toBeChecked();
});
