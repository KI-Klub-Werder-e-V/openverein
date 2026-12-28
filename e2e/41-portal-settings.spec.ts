import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

test('portal settings: the club switches a portal function off and on again', async ({ page }) => {
  await signIn(page);
  await page.goto('/einstellungen');
  const resign = page.getByRole('region', { name: 'Mitgliederportal' }).getByRole('checkbox', { name: 'Kündigen' });
  await expect(resign).toBeChecked();
  // Controlled by the saved value: it flips once the server has stored it.
  await resign.click();
  await expect(resign).not.toBeChecked();
  await expect.poll(async () => (await (await page.request.get('/api/v1/organization')).json()).portalFeatures.resignation).toBe(false);
  await resign.click();
  await expect(resign).toBeChecked();
  await expect.poll(async () => (await (await page.request.get('/api/v1/organization')).json()).portalFeatures.resignation).toBe(true);
});

test('Profilpflege setzt eine Profilart und eine ausdrückliche Aktivierung voraus', async ({ page }) => {
  await signIn(page);
  await page.goto('/einstellungen');
  const profile = page.getByRole('checkbox', { name: 'Profil pflegen' });
  const hint = page.getByRole('link', { name: 'Einstellungen → Profile' });
  await expect(profile).toBeDisabled();
  await expect(profile).not.toBeChecked();
  await hint.click();
  await page.getByRole('button', { name: 'Art hinzufügen' }).click();
  await page.getByLabel('Bezeichnung').fill('Trainer');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByText('Gespeichert.')).toBeVisible();
  await page.getByRole('link', { name: 'Verein', exact: true }).click();
  await expect(profile).toBeEnabled();
  await expect(profile).not.toBeChecked();
  await expect(hint).toHaveCount(0);
  await profile.click();
  await expect(profile).toBeChecked();
  await page.goto('/einstellungen/profile');
  await page.getByRole('button', { name: 'Trainer entfernen' }).click();
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByText('Gespeichert.')).toBeVisible();
  await page.getByRole('link', { name: 'Verein', exact: true }).click();
  await expect(profile).toBeDisabled();
  await expect(profile).not.toBeChecked();
  await expect(hint).toBeVisible();
});
