import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

test('ledger import: chart CSV with dry run, then a DATEV booking batch with opening balances, imported once and rolled back', async ({ page }) => {
  await signIn(page);
  await page.goto('/buchhaltung/import');
  await expect(page.getByRole('heading', { name: 'Kontenplan' })).toBeVisible();

  // Chart first: the dry run lists what changes, nothing is written before the confirm.
  await page.getByLabel('Kontenplan-Datei (CSV)').setInputFiles('tests/fixtures/datev/Kontenplan.csv');
  await page.getByRole('button', { name: 'Probelauf' }).first().click();
  const effects = page.getByRole('list', { name: 'Konten im Probelauf' });
  await expect(effects).toContainText('4700 Sponsoring Trikotwerbung');
  await expect(page.getByText('Nicht übernommen, weil OpenVerein dafür kein Feld hat: Steuerschlüssel.')).toBeVisible();
  await page.getByRole('button', { name: /Konten übernehmen$/ }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Kontenplan übernommen' })).toBeVisible();

  // DATEV batch: Saldenvortrag and two months of bookings, one row with an unknown account.
  await page.getByLabel('Buchungsstapel (EXTF_….csv)').setInputFiles('tests/fixtures/datev/EXTF_Buchungsstapel_2026.csv');
  await page.getByRole('button', { name: 'Probelauf' }).last().click();
  await expect(page.getByText('Stapel 01.01.2026 bis 28.02.2026')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Hinweise je Zeile' })).toContainText('Konto 4711 gibt es im Kontenplan nicht');
  await page.getByText('6 Buchungen ansehen').click();
  await expect(page.getByRole('table', { name: 'Buchungen im Probelauf' })).toContainText('Kursgebühr Yoga Frühjahr');
  await page.getByRole('button', { name: /^6 Buchungen über .* importieren$/ }).click();
  await expect(page.getByRole('status').filter({ hasText: '6 Buchungen importiert' })).toBeVisible();

  // The same file again books nothing.
  await page.getByLabel('Buchungsstapel (EXTF_….csv)').setInputFiles('tests/fixtures/datev/EXTF_Buchungsstapel_2026.csv');
  await page.getByRole('button', { name: 'Probelauf' }).last().click();
  await expect(page.getByRole('button', { name: 'Nichts Neues zu buchen' })).toBeDisabled();

  // Roll back: reversal entries on the original dates.
  const run = page.locator('.ledger-import-runs li').first();
  await run.getByRole('button', { name: 'Zurücknehmen' }).click();
  await run.getByRole('button', { name: 'Stornieren' }).click();
  await expect(run).toContainText('zurückgenommen');
});
