import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

const RED = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGM4IScHAAK2AQU0pnWqAAAAAElFTkSuQmCC', 'base64');
const BLUE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGOQkzsBAAFiAQURG6MhAAAAAElFTkSuQmCC', 'base64');

test('club colours: a very light colour is flagged but saved, and the logo can be replaced', async ({ page }) => {
  await signIn(page);
  await page.goto('/einstellungen');

  const rail = page.getByLabel('Hauptfarbe');
  const railSettings = page.locator('.brand-color').filter({ has: rail });
  await rail.fill('#707070');
  await railSettings.getByRole('button', { name: 'Übernehmen' }).click();
  await expect(page.locator('.rail')).toHaveCSS('color', 'rgb(255, 255, 255)');
  const nav = page.locator('.rail-link').first();
  await nav.click();
  await expect(nav).toHaveAttribute('aria-current', 'page');
  await expect(nav).toHaveCSS('color', 'rgb(0, 0, 0)');
  await page.goto('/einstellungen');
  await rail.fill('#ffffff');
  await railSettings.getByRole('button', { name: 'Übernehmen' }).click();
  await expect(page.locator('.rail')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await nav.hover();
  await expect(nav).toHaveCSS('background-color', 'rgb(235, 235, 235)');
  await railSettings.getByRole('button', { name: 'Zurücksetzen' }).click();
  await expect(railSettings.getByRole('button', { name: 'Zurücksetzen' })).toHaveCount(0);

  const accent = page.getByLabel('Akzentfarbe');
  await accent.fill('#ffee88');
  await expect(page.getByText(/^Wenig Kontrast:/)).toBeVisible();
  const sample = page.getByText('Vorschau', { exact: true }).last();
  await expect(sample).toHaveCSS('background-color', 'rgb(255, 238, 136)');
  await expect(sample).toHaveCSS('color', 'rgb(0, 0, 0)');
  const saved = page.waitForResponse((r) => r.url().endsWith('/api/v1/organization') && r.request().method() === 'PATCH');
  await page.getByRole('button', { name: 'Übernehmen' }).click();
  expect((await saved).status()).toBe(200);
  await expect(page.getByRole('button', { name: 'Zurücksetzen' })).toBeVisible();
  if (process.env.SHOTS_DIR) await page.screenshot({ path: `${process.env.SHOTS_DIR}/colours.png`, fullPage: true });

  // The settings hold a second file field since the club signature arrived; pick the logo one by its button text.
  const logoUpload = page.getByLabel(/^(Logo hochladen|Anderes Logo)$/);
  await logoUpload.setInputFiles({ name: 'rot.png', mimeType: 'image/png', buffer: RED });
  const preview = page.getByRole('img', { name: 'Aktuelles Logo' });
  await expect(preview).toBeVisible();
  const first = await preview.getAttribute('src');
  await logoUpload.setInputFiles({ name: 'blau.png', mimeType: 'image/png', buffer: BLUE });
  await expect(preview).not.toHaveAttribute('src', first!);
  await expect.poll(() => preview.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBe(1);

  await page.getByRole('button', { name: 'Zurücksetzen' }).click();
  await expect(page.getByText(/^Wenig Kontrast:/)).toHaveCount(0);
});

test('public application: submit button uses the club accent colour', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await signIn(page);
  const slug = `farben-${Date.now()}`;
  const form = await page.request.post('/api/v1/application-forms', { data: {
    slug, title: 'Mitglied werden', feePlanIds: [], askMandate: false, consentText: 'Ich erkenne die Satzung an.',
  } });
  expect(form.status()).toBe(201);
  const saved = await page.request.patch('/api/v1/organization', { headers: { 'if-match': '*' }, data: { brandSecondary: '#8a1c7c' } });
  expect(saved.status()).toBe(200);
  try {
    await page.goto(`/aufnahme/${slug}`);
    const submit = page.getByRole('button', { name: 'Antrag abschicken' });
    await expect(submit).toBeVisible();
    await page.waitForFunction(() => document.documentElement.style.getPropertyValue('--accent').includes('#8a1c7c'));
    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.mouse.move(0, 0);
      const base = scheme === 'light' ? 'rgb(138, 28, 124)' : 'rgb(168, 87, 158)';
      await expect(submit).toHaveCSS('background-color', base);
      await submit.evaluate((button) => button.setAttribute('disabled', ''));
      await submit.hover();
      await expect(submit).toHaveCSS('opacity', '0.55');
      await expect(submit).toHaveCSS('background-color', base);
      await submit.evaluate((button) => button.removeAttribute('disabled'));
      await expect(submit).toHaveCSS('background-color', scheme === 'light' ? 'rgb(119, 24, 107)' : 'rgb(160, 93, 151)');
      await expect(submit).toHaveCSS('color', 'rgb(255, 255, 255)');
    }
    await page.emulateMedia({ colorScheme: 'light' });
    await page.mouse.move(0, 0);
    await page.setViewportSize({ width: 390, height: 844 });
    const changed = await page.request.patch('/api/v1/organization', { headers: { 'if-match': '*' }, data: { brandSecondary: '#808080' } });
    expect(changed.status()).toBe(200);
    await page.reload();
    await expect(submit).toHaveCSS('color', 'rgb(0, 0, 0)');
    await submit.hover();
    await expect(submit).toHaveCSS('background-color', 'rgb(110, 110, 110)');
    await expect(submit).toHaveCSS('color', 'rgb(255, 255, 255)');
  } finally {
    const restored = await page.request.patch('/api/v1/organization', { headers: { 'if-match': '*' }, data: { brandSecondary: null } });
    expect(restored.status()).toBe(200);
  }
});
