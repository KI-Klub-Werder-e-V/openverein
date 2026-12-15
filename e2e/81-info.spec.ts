import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

test('settings: installed version, update check and release notes', async ({ page }) => {
  await signIn(page);
  // The server would ask GitHub; the test answers for it.
  await page.route('**/api/v1/system/latest-release', (r) => r.fulfill({ json: { version: '99.0.0', newer: true, publishedAt: '2027-01-02T10:00:00Z', notes: 'Kurz gesagt: **viel Neues**.\n\n## Neu\n\n- **Suche:** schneller ([#1](https://example.org))\n- Zweiter Punkt', url: 'https://github.com/KI-Klub-Werder-e-V/openverein/releases/tag/v99.0.0' } }));
  await page.goto('/einstellungen');
  await page.getByRole('navigation', { name: 'Einstellungen' }).getByRole('link', { name: 'Info' }).click();
  await expect(page.locator('.facts')).toContainText(/Installierte Version\d+\.\d+\.\d+Letztes Update\d\d\.\d\d\.\d{4}/);
  await page.getByRole('button', { name: 'Auf Updates prüfen' }).click();
  await expect(page.getByRole('heading', { name: 'Version 99.0.0 ist verfügbar' })).toBeVisible();
  await expect(page.getByText('./ovctl update')).toBeVisible();
  await page.getByText('Änderungen anzeigen').click();
  await expect(page.getByRole('heading', { name: 'Neu', exact: true })).toBeVisible();
  await expect(page.locator('.release-notes li')).toHaveText(['Suche: schneller (#1)', 'Zweiter Punkt']);
});
