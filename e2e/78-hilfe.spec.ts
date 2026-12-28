import { expect, test, type Page } from '@playwright/test';
import { signIn } from './helpers.ts';

/** The menu rail; the page has a second complementary region for background jobs. */
const rail = (page: Page) => page.getByRole('complementary').filter({ has: page.getByRole('navigation', { name: 'Hauptnavigation' }) });

test('Hilfe: öffnet den Abschnitt zur aktuellen Seite, wechselt Kapitel und steht in der Befehlspalette', async ({ page }) => {
  await signIn(page);

  // From the fee runs the help must land in the chapter about fees, at the fee run itself.
  await page.goto('/beitraege/laeufe');
  await rail(page).getByRole('link', { name: 'Hilfe', exact: true }).click();
  await expect(page).toHaveURL(/\/hilfe\/3\?zu=4$/);
  await expect(page.getByRole('heading', { name: /Beitragslauf/, level: 2 })).toBeVisible();

  // The chapter text is really there: headings, a table, the section list beside it.
  await expect(page.getByRole('navigation', { name: 'Abschnitte' }).getByRole('link', { name: /Beitragslauf/ })).toBeVisible();
  await expect(page.locator('.help-body table').first()).toBeVisible();

  // Another chapter through the tabs.
  await page.getByRole('navigation', { name: 'Kapitel' }).getByRole('link', { name: '4. Bank' }).click();
  await expect(page).toHaveURL(/\/hilfe\/4$/);
  await expect(page.getByRole('heading', { name: /Bankkonto anlegen/ })).toBeVisible();

  // A link to another chapter stays inside the app.
  await page.goto('/hilfe/2');
  const toChapterThree = page.locator('.help-body a[href^="/hilfe/3"]').first();
  await expect(toChapterThree).toBeVisible();

  // A chapter that does not exist says so instead of spinning forever or staying blank.
  await page.goto('/hilfe/99');
  await expect(page.getByRole('alert')).toContainText('Dieses Kapitel gibt es nicht');
  await page.goto('/hilfe/abc');
  await expect(page.getByRole('alert')).toContainText('Dieses Kapitel gibt es nicht');

  // Pages without their own section open the table of contents.
  await page.goto('/');
  await rail(page).getByRole('link', { name: 'Hilfe', exact: true }).click();
  await expect(page).toHaveURL(/\/hilfe$/);
  await expect(page.locator('.help-toc').getByRole('link', { name: /^4\. Bank/ })).toBeVisible();

  // And the command palette knows the way, too.
  await page.goto('/bank/abgleich');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible(); // the shortcut needs the page's key handler
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox', { name: 'Befehl oder Suche' }).fill('Hilfe');
  await page.getByRole('option', { name: 'Hilfe zu dieser Seite' }).click();
  await expect(page).toHaveURL(/\/hilfe\/4\?zu=4-4$/);
});
