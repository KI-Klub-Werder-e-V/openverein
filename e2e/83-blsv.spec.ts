import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

test('BLSV: fehlende Spartennummer ergänzen und Excel-Datei herunterladen', async ({ page }) => {
  await signIn(page);
  const group = await page.request.post('/api/v1/groups', { data: { name: 'Laienspiel', shortCode: 'BLSV-LS' } });
  expect(group.ok()).toBe(true);
  const { id } = await group.json();
  // Use an early census date so other specs' modern memberships do not affect the report.
  const member = await page.request.post('/api/v1/members', { data: {
    firstName: 'Ina', lastName: 'Bühne', gender: 'female', birthDate: '1970-02-01', joinDate: '2000-01-01', groupIds: [id],
  } });
  expect(member.ok()).toBe(true);
  await page.goto('/mitglieder/bestandserhebung?jahr=2000');
  await expect(page.getByLabel('Jahr')).toHaveValue('2000');
  await expect(page.getByRole('link', { name: 'CSV' })).toHaveAttribute('href', '/api/v1/reports/census.csv?year=2000');
  await page.getByLabel('Meldestelle').selectOption('blsv');
  const excel = page.getByRole('button', { name: 'Excel (.xlsx)' });
  await excel.click();
  await page.getByText('Fehlende Angaben anzeigen', { exact: false }).click();
  await expect(page.getByRole('alert')).toContainText(`Mitglied ${(await member.json()).membershipNumber} – Spartennummer`);

  await page.goto(`/gruppen/${id}`);
  await page.getByRole('button', { name: /BLSV-Spartennummer bearbeiten/ }).click();
  await page.getByLabel('BLSV-Spartennummer').fill('9');
  await page.getByLabel('BLSV-Spartennummer').press('Enter');
  await expect(page.getByRole('button', { name: /BLSV-Spartennummer bearbeiten/ })).toContainText('9');
  await page.goto('/mitglieder/bestandserhebung?jahr=2000&meldestelle=blsv');
  const downloaded = page.waitForEvent('download');
  await excel.click();
  expect((await downloaded).suggestedFilename()).toBe('BLSV-2000.xlsx');
});
