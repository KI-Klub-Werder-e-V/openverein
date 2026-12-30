import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

for (const touch of [false, true]) {
  test.describe(touch ? 'Touch' : 'Desktop', () => {
    test.use({ hasTouch: touch, viewport: { width: touch ? 320 : 1280, height: 800 } });

    test('Anlegeaktionen und Feldmeldungen folgen dem gleichen Muster', async ({ page }) => {
      await signIn(page);
      const styles = new Set<string>();
      for (const path of ['/mitglieder', '/gruppen', '/spenden']) {
        await page.goto(path);
        const create = page.locator('.page-actions .btn-primary');
        await expect(create).toBeVisible();
        await expect(create).toHaveCSS('height', touch ? '44px' : '36px');
        await expect(create.locator('svg')).toHaveCSS('width', '16px');
        styles.add(await create.evaluate(el => {
          const s = getComputedStyle(el);
          return [s.backgroundColor, s.color, s.padding, s.borderRadius, s.gap, s.font].join('/');
        }));
      }
      expect(styles.size).toBe(1);
      await page.getByRole('button', { name: 'Spende erfassen' }).click();
      const sheet = page.getByRole('dialog');
      const amount = sheet.getByLabel('Betrag', { exact: true });
      await amount.fill('abc');
      await expect(amount).toHaveAttribute('aria-invalid', 'true');
      await expect(amount).toHaveAccessibleDescription('Bitte einen Betrag wie 12,50 eingeben.');
      await amount.fill('12,50');
      await expect(amount).not.toHaveAttribute('aria-describedby');
      await expect(sheet.locator('.sheet-body')).toBeVisible();
      expect(await sheet.locator('.sheet-body').evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
      await page.keyboard.press('Escape');
      await expect(sheet).toBeHidden();
    });
  });
}

test('Nachladen bleibt während der Anfrage gesperrt', async ({ page }) => {
  await signIn(page);
  const first = Promise.withResolvers<void>();
  const pending = Promise.withResolvers<void>();
  await page.route('**/api/v1/audit-events?*', async route => {
    const next = new URL(route.request().url()).searchParams.has('cursor');
    await (next ? pending : first).promise;
    await route.fulfill({ json: { items: [], nextCursor: next ? null : 42 } });
  });
  await page.goto('/einstellungen/protokoll');
  try {
    await expect(page.getByRole('table').getByRole('status')).toHaveText('Einträge werden geladen …');
  } finally {
    first.resolve();
  }
  const more = page.getByRole('button', { name: 'Ältere laden' });
  await more.click();
  try {
    await expect(more).toBeDisabled();
    await expect(more).toHaveAttribute('aria-busy', 'true');
  } finally {
    pending.resolve();
  }
  await expect(more).toBeHidden();
});

test('Schmale Seiten scrollen nur innerhalb von Tabellen und Reitern quer', async ({ page }) => {
  await signIn(page);
  await page.setViewportSize({ width: 320, height: 800 });
  // Keep the long public URL in the fixture even when no other test has created a form yet.
  await page.route('**/api/v1/application-forms', async route => {
    const response = await route.fetch();
    const forms = await response.json();
    await route.fulfill({ response, json: [...forms, {
      id: 'long-url', title: 'Mitglied werden', active: true,
      url: 'https://verein.example/aufnahme/mitgliedschaftinderjugendabteilung',
    }] });
  });
  for (const [path, content] of [
    ['/einstellungen', '#portal'],
    ['/einstellungen/aufnahme', '.timeline a[href$="mitgliedschaftinderjugendabteilung"]'],
    ['/fuehrungszeugnisse/einstellungen', '#pc-general'],
    ['/kommunikation', '.mail-edit'],
    ['/hilfe/4', '.help-body'],
  ] as const) {
    await page.goto(path);
    await expect(page.locator(content).first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), path).toBe(320);
  }
});

test('Mitgliedermenüs bleiben beim Öffnen im sichtbaren Bereich', async ({ page }) => {
  await signIn(page);
  await page.goto('/mitglieder');
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const selector of ['.io-menu', '.viewpick > summary', '.toolbar summary.btn-ghost']) {
      const trigger = page.locator(selector);
      await trigger.click();
      const menu = page.locator('details[open] > .menu-list');
      await expect(menu).toBeVisible();
      await expect.poll(() => menu.evaluate(el => {
        const rect = el.getBoundingClientRect();
        return rect.left >= 0 && rect.right <= document.documentElement.clientWidth;
      }), { message: selector + ' bei ' + width }).toBe(true);
      await trigger.click();
    }
  }
});
