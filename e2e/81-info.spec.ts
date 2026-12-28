import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

test('settings: installed version, update check and release notes', async ({ page }) => {
  await signIn(page);
  // The server would ask GitHub; the test answers for it: first unreachable, then a release, then nothing newer.
  let asked = 0;
  const release = { version: '99.0.0', newer: true, publishedAt: '2027-01-02T10:00:00Z', notes: 'Kurz gesagt: **viel Neues**.\r\n\r\n## Neu\r\n\r\n- **Suche:** schneller ([#1](https://example.org))\r\n- Zweiter Punkt\r\n\r\n#200 ist dabei.', url: 'https://github.com/KI-Klub-Werder-e-V/openverein/releases/tag/v99.0.0' };
  await page.route('**/api/v1/system/latest-release', (r) => (++asked === 1
    ? r.fulfill({ status: 502, contentType: 'application/problem+json', json: { type: 'release-check', title: 'GitHub antwortet gerade nicht.', status: 502 } })
    : r.fulfill({ json: { ...release, newer: asked === 2 } })));
  await page.goto('/einstellungen');
  await page.getByRole('navigation', { name: 'Einstellungen' }).getByRole('link', { name: 'Info' }).click();
  await expect(page.locator('section[aria-labelledby="info-title"] .facts')).toContainText(/Installierte Version\d+\.\d+\.\d+Letztes Update\d\d\.\d\d\.\d{4}/);
  expect(asked).toBe(0);
  await page.getByRole('button', { name: 'Auf Updates prüfen' }).click();
  await expect(page.getByRole('alert')).toContainText('GitHub antwortet gerade nicht.');
  await expect(page.locator('section[aria-labelledby="info-title"] .facts')).toBeVisible();
  await page.getByRole('button', { name: 'Auf Updates prüfen' }).click();
  await expect(page.getByRole('heading', { name: 'Version 99.0.0 ist verfügbar' })).toBeVisible();
  await expect(page.getByText('./ovctl update')).toBeVisible();
  await page.getByText('Änderungen anzeigen').click();
  await expect(page.getByRole('heading', { name: 'Neu', exact: true })).toBeVisible();
  await expect(page.locator('.release-notes li')).toHaveText(['Suche: schneller (#1)', 'Zweiter Punkt']);
  await expect(page.locator('.release-notes p').filter({ hasText: '#200 ist dabei.' })).toBeVisible();
  await page.getByRole('button', { name: 'Auf Updates prüfen' }).click();
  await expect(page.getByText('Du nutzt die neueste veröffentlichte Version.')).toBeVisible();
});
