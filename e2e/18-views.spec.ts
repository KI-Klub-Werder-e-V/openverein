import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

test('member list: filter chip by age, save the view, open it again from the picker', async ({ page }) => {
  await signIn(page);
  const year = new Date().getFullYear();
  await page.request.post('/api/v1/members', { data: { firstName: 'Fiona', lastName: 'Filterkind', birthDate: `${year - 9}-02-02`, joinDate: '2024-01-01' } });
  await page.goto('/mitglieder');
  // "+ Filter" adds a chip whose editor opens in place.
  await page.getByText('Filter', { exact: true }).click();
  await page.getByRole('button', { name: 'Alter' }).click();
  await page.getByLabel('bis (Alter)').fill('12');
  await page.getByRole('button', { name: 'Anwenden' }).click();
  await expect(page.getByRole('group', { name: 'Aktive Filter' })).toContainText('Alter bis 12');
  await expect(page.getByRole('table', { name: 'Mitglieder' })).toContainText('Filterkind, Fiona');

  await page.getByText('Ansicht', { exact: true }).click();
  await page.getByRole('button', { name: 'Aktuelle Filter als Ansicht speichern' }).click();
  await page.getByLabel('Name der Ansicht').fill('Kinder bis 12');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByRole('group', { name: 'Aktive Filter' })).toContainText('Gespeichert, nur für Dich');

  await page.goto('/mitglieder');
  await page.getByText('Ansicht', { exact: true }).click();
  await page.getByRole('list', { name: 'Gespeicherte Ansichten' }).getByRole('button', { name: /^Kinder bis 12\b(?!.*löschen)/ }).click();
  await expect(page).toHaveURL(/alter_bis=12/);
  // Removing the chip clears the filter.
  await page.getByRole('button', { name: 'Filter Alter entfernen' }).click();
  await expect(page).not.toHaveURL(/alter_bis/);
});
