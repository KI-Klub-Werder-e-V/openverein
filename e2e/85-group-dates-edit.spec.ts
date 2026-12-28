import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

// Issue #232: a group membership's start and end dates can be corrected from the member sheet.
test('group membership: correct the start date and the end date in the member sheet', async ({ page }) => {
  await signIn(page);
  const h = () => ({ 'idempotency-key': randomUUID() });
  const code = Date.now().toString(36).slice(-5);
  const group = await (await page.request.post('/api/v1/groups', { headers: h(), data: { name: `Korrektur${code}`, shortCode: `K${code}`.slice(0, 8), kind: 'division', color: 'gruen' } })).json();
  const member = await (await page.request.post('/api/v1/members', { headers: h(), data: { firstName: 'Kora', lastName: `Gruppe${code}`, joinDate: '2024-01-01' } })).json();
  const gm = await page.request.post('/api/v1/group-memberships', { headers: h(), data: { memberId: member.id, groupId: group.id, validFrom: '2025-03-01' } });
  expect(gm.status()).toBe(201);

  await page.goto(`/mitglieder/${member.id}`);
  const sheet = page.getByRole('dialog', { name: `Gruppe${code}, Kora` });
  const membership = sheet.getByRole('region', { name: 'Mitgliedschaft' });
  await expect(sheet.locator('.court-row').filter({ hasText: `Korrektur${code}` })).toContainText('01.03.2025');

  // The start date was entered too late: correct it to the first of February.
  await sheet.getByRole('button', { name: `Korrektur${code}: Zeitraum bearbeiten` }).click();
  await sheet.getByLabel('ab', { exact: true }).fill('2025-02-01');
  await sheet.getByRole('button', { name: 'Speichern' }).click();
  await expect(sheet.locator('.court-row').filter({ hasText: `Korrektur${code}` })).toContainText('01.02.2025');
  await expect(sheet.getByRole('button', { name: 'Speichern' })).toHaveCount(0);

  // An end before the start is refused, and the form says why.
  await sheet.getByRole('button', { name: `Korrektur${code}: Zeitraum bearbeiten` }).click();
  await sheet.getByLabel('bis (leer = offen)').fill('2025-01-15');
  await sheet.getByRole('button', { name: 'Speichern' }).click();
  await expect(sheet.getByRole('alert')).toContainText('Das Ende liegt vor dem Beginn.');
  await sheet.getByRole('button', { name: 'Abbrechen' }).click();

  // A later end is saved.
  await sheet.getByRole('button', { name: `Korrektur${code}: Zeitraum bearbeiten` }).click();
  await sheet.getByLabel('bis (leer = offen)').fill('2025-12-31');
  await sheet.getByRole('button', { name: 'Speichern' }).click();
  await expect(sheet.locator('.court-row').filter({ hasText: `Korrektur${code}` })).toContainText('31.12.2025');
  await expect(membership).toBeVisible();
});
