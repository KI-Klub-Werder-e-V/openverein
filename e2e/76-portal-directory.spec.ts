import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { enableProfileMaintenance, mailedCode, signIn } from './helpers.ts';

test('portal directory: the club switches it on, a member finds the others under Mitglieder, also on a phone', async ({ page, request }) => {
  await signIn(page);
  const h = () => ({ 'idempotency-key': randomUUID() });
  const stamp = Date.now();
  const email = `verzeichnis-${stamp}@example.org`;
  await page.request.post('/api/v1/members', { headers: h(), data: { firstName: 'Vera', lastName: `Verzeichnis${stamp}`, email, birthDate: '1980-01-01', joinDate: '2024-01-01' } });
  await page.request.post('/api/v1/members', { headers: h(), data: { firstName: 'Otto', lastName: `Nachbar${stamp}`, birthDate: '1980-01-01', joinDate: '2024-01-01' } });

  await page.goto('/einstellungen');
  const directory = page.getByRole('region', { name: 'Mitgliederportal' }).getByRole('checkbox', { name: 'Mitgliederverzeichnis' });
  await expect(directory).not.toBeChecked();
  await directory.click();
  await expect.poll(async () => (await (await page.request.get('/api/v1/organization')).json()).portalFeatures.directory).toBe(true);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/portal');
  await page.getByLabel('E-Mail').fill(email);
  await page.getByRole('button', { name: 'Code schicken' }).click();
  await page.getByLabel('Code').fill(await mailedCode(request, email));
  await page.getByRole('button', { name: 'Anmelden' }).click();
  await page.getByRole('link', { name: 'Mitglieder' }).click();
  await expect(page.getByRole('heading', { name: 'Mitglieder' })).toBeVisible();
  await expect(page.getByText(`Otto Nachbar${stamp}`)).toBeVisible();
  const ownEntry = page.locator('.portal-directory').getByText(`Vera Verzeichnis${stamp}`, { exact: true });
  const hide = page.getByRole('checkbox', { name: /im Mitgliederverzeichnis verbergen/ });
  await expect(ownEntry).toBeVisible();
  await hide.click();
  await expect(ownEntry).toHaveCount(0);
  await page.reload();
  await expect(hide).toBeChecked();
  await expect(page.getByText(`Otto Nachbar${stamp}`)).toBeVisible();
  await expect(ownEntry).toHaveCount(0);
  await hide.click();
  await expect(ownEntry).toBeVisible();
  // The extra tab still fits a 390 px phone.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);

  // The profile can independently hide this entry. Its status must update without reloading.
  const before = await (await page.request.get('/api/v1/organization')).json();
  await enableProfileMaintenance(page.request);
  await page.goto('/portal');
  await page.getByRole('button', { name: 'Profil', exact: true }).click();
  await page.getByLabel(/Profil verbergen/).check();
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByText('Gespeichert.')).toBeVisible();
  await page.getByRole('link', { name: 'Mitglieder' }).click();
  await expect(page.getByText(/weil das Profil verborgen ist/)).toBeVisible();
  await expect(hide).toHaveCount(0);
  await expect(ownEntry).toHaveCount(0);

  // Back to the default, so later specs see the portal as before.
  await page.request.patch('/api/v1/organization', { headers: { 'if-match': '*' }, data: { portalFeatures: { ...before.portalFeatures, directory: false } } });
  if (!before.hasProfileTypes) expect((await page.request.put('/api/v1/profile-types', { data: { types: [] } })).ok()).toBe(true);
});
