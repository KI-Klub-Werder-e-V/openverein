import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { signIn } from './helpers.ts';

const ROUTES = [
  '/', '/aufgaben', '/mitglieder', '/mitglieder/haushalte', '/mitglieder/dubletten', '/mitglieder/bestandserhebung', '/mitglieder/ehrungen', '/mitglieder/arbeitsstunden', '/gruppen', '/fuehrungszeugnisse', '/fuehrungszeugnisse/einstellungen', '/termine', '/versammlungen',
  '/beitraege', '/beitraege/laeufe', '/rechnungen', '/rechnungen/mahnwesen', '/rechnungen/artikel', '/rechnungen/angebote', '/bank', '/bank/abgleich', '/bank/lastschriften',
  '/buchhaltung', '/buchhaltung/euer', '/buchhaltung/haushaltsplan', '/buchhaltung/konten', '/buchhaltung/einstellungen', '/buchhaltung/export', '/buchhaltung/belege', '/buchhaltung/kassenbuch', '/buchhaltung/pauschalen',
  '/spenden', '/spenden/bestaetigungen', '/spenden/einstellungen', '/antraege', '/kommunikation', '/kommunikation/umfragen', '/dokumente', '/dokumente/inventar',
  '/einstellungen', '/einstellungen/email', '/einstellungen/aufnahme', '/einstellungen/import', '/einstellungen/datenschutz', '/einstellungen/export',
  '/einstellungen/felder', '/einstellungen/sicherheit', '/einstellungen/zugaenge', '/einstellungen/rollen', '/einstellungen/api', '/einstellungen/webhooks', '/einstellungen/protokoll', '/einstellungen/info',
  '/hilfe', '/hilfe/4',
];

/** Serious and critical WCAG 2.2 A/AA findings on the page as it is now. */
async function audit(page: Page, route: string) {
  const builder = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']);
  // The mail preview is deliberately an opaque sandboxed iframe. axe's recursive frame transport can stall on it;
  // legacy mode still checks the communication page and keeps axe's built-in same-origin frame handling.
  if (route === '/kommunikation') builder.setLegacyMode();
  const { violations } = await builder.analyze();
  return violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${route} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`);
}

for (const colorScheme of ['light', 'dark'] as const) {
  for (const route of ROUTES) test(`accessibility: no serious or critical axe findings on ${route} (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await signIn(page);
    await page.goto(route);
    await expect(page.locator('main h1, main h2').first()).toBeVisible();
    expect(await audit(page, route)).toEqual([]);
  });
}

for (const colorScheme of ['light', 'dark'] as const) test(`accessibility: sign-in page, portal sign-in and an open member sheet (${colorScheme})`, async ({ page }) => {
  await page.emulateMedia({ colorScheme });
  // Not signed in yet: the sign-in page first.
  await page.goto('/anmelden');
  await expect(page.getByRole('heading', { name: 'Anmelden' })).toBeVisible();
  const found = await audit(page, '/anmelden');
  await page.goto('/portal');
  await expect(page.getByRole('heading').first()).toBeVisible();
  found.push(...(await audit(page, '/portal')));
  await signIn(page);
  await page.goto('/mitglieder?neu=1');
  const sheet = page.getByRole('dialog');
  await expect(sheet).toBeVisible();
  // Visible is not yet still: the sheet fades in, and axe would measure the contrast through it at part opacity.
  await sheet.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  found.push(...(await audit(page, 'member sheet')));
  expect(found).toEqual([]);
});

test('keyboard: skip link first, palette opens and closes from the keyboard', async ({ page }) => {
  await signIn(page);
  await page.goto('/mitglieder');
  await expect(page.getByRole('heading', { name: 'Mitglieder', level: 1 })).toBeVisible();
  // From the top of the document, as after a fresh page load.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Zum Inhalt springen' })).toBeInViewport();
  await expect(page.getByRole('link', { name: 'Zum Inhalt springen' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
  await page.keyboard.press('Control+k');
  const palette = page.getByRole('dialog');
  await expect(palette).toBeVisible();
  await page.keyboard.type('Gruppen');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/gruppen$/);
  await expect(palette).toBeHidden();
});
