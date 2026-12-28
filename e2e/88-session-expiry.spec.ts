import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

const hint = 'Danach geht es auf der Seite weiter, die Du geöffnet hattest.';

// A session that runs out while a page is open sends the person to the sign-in at once, with that page as the way back.
test('session expiry: the open page jumps to the sign-in and remembers where it was', async ({ page, context }) => {
  await signIn(page);
  await page.goto('/mitglieder');
  await expect(page.getByRole('heading', { name: 'Mitglieder', level: 1 })).toBeVisible();

  // The session ends (the cookie is gone, like after the idle timeout): the next request answers 401.
  await context.clearCookies();
  await page.getByRole('link', { name: 'Gruppen', exact: true }).first().click();

  await expect(page).toHaveURL(/\/anmelden\?zurueck=%2Fgruppen$/);
  await expect(page.getByRole('heading', { name: 'Anmelden', level: 1 })).toBeVisible();
  await expect(page.getByText(hint)).toBeVisible();
});

// After a minute the cached "who am I?" is stale: the next page asks again and learns first that the session is gone.
test('session expiry: also when the stale "who am I?" notices it first', async ({ page, context }) => {
  await page.clock.install();
  await signIn(page);
  await page.goto('/mitglieder');
  await expect(page.getByRole('heading', { name: 'Mitglieder', level: 1 })).toBeVisible();
  await page.clock.fastForward('02:00');
  await context.clearCookies();
  await page.getByRole('link', { name: 'Gruppen', exact: true }).first().click();
  await expect(page).toHaveURL(/\/anmelden\?zurueck=%2Fgruppen$/);
  await expect(page.getByText(hint)).toBeVisible();
});

test('session expiry: a link to an internal page while signed out comes back there after signing in', async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  await page.goto('/mitglieder?q=anna');
  await expect(page).toHaveURL(/\/anmelden\?zurueck=%2Fmitglieder%3Fq%3Danna$/);
  await expect(page.getByText(hint)).toBeVisible();
});

test('session expiry: a wrong password on the sign-in page does not count as an expired session', async ({ page }) => {
  await page.goto('/anmelden');
  await page.getByLabel('E-Mail').fill('niemand@example.org');
  await page.getByLabel('Passwort').fill('falsches-passwort-123');
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('E-Mail oder Passwort stimmen nicht.');
  await expect(page).toHaveURL(/\/anmelden$/);
  await expect(page.getByText(hint)).toHaveCount(0);
});

test('session expiry: an unsafe return address is ignored', async ({ page }) => {
  await page.goto('/anmelden?zurueck=%2F%2Fevil.example');
  await expect(page.getByRole('heading', { name: 'Anmelden', level: 1 })).toBeVisible();
  await expect(page.getByText(hint)).toHaveCount(0);
});

// The page is opened with a running session, so the sign-in page loads the club's name only after "Abmelden".
test('signing out shows the sign-in page with the club name', async ({ page }) => {
  await signIn(page);
  await page.route('**/api/v1/auth/logout', (r) => r.fulfill({ status: 204 })); // keep the session for later specs
  await page.goto('/mitglieder');
  await page.getByRole('button', { name: 'Abmelden' }).click();
  await expect(page).toHaveURL(/\/anmelden$/);
  await expect(page.locator('.auth-aside .brand')).toHaveText(/\S/);
});
