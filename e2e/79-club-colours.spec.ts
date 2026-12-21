import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

const RED = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGM4IScHAAK2AQU0pnWqAAAAAElFTkSuQmCC', 'base64');
const BLUE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGOQkzsBAAFiAQURG6MhAAAAAElFTkSuQmCC', 'base64');

test('club colours: a very light colour is flagged but saved, and the logo can be replaced', async ({ page }) => {
  await signIn(page);
  await page.goto('/einstellungen');

  const accent = page.getByLabel('Akzentfarbe');
  await accent.fill('#ffee88');
  await expect(page.getByText(/^Sehr hell:/)).toBeVisible();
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
  await expect(page.getByText(/^Sehr hell:/)).toHaveCount(0);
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
    const colors = await submit.evaluate((button) => {
      const sample = document.createElement('span');
      sample.style.backgroundColor = 'var(--accent)';
      document.body.append(sample);
      const expected = getComputedStyle(sample).backgroundColor;
      const actual = getComputedStyle(button).backgroundColor;
      sample.remove();
      return { actual, expected };
    });
    expect(colors.actual).toBe(colors.expected);
    await page.emulateMedia({ colorScheme: 'dark' });
    const expectedDarkColor = await submit.evaluate(() => {
      const sample = document.createElement('span');
      sample.style.backgroundColor = 'var(--accent)';
      document.body.append(sample);
      const expected = getComputedStyle(sample).backgroundColor;
      sample.remove();
      return expected;
    });
    await expect.poll(() => submit.evaluate((button) => getComputedStyle(button).backgroundColor)).toBe(expectedDarkColor);
  } finally {
    const restored = await page.request.patch('/api/v1/organization', { headers: { 'if-match': '*' }, data: { brandSecondary: null } });
    expect(restored.status()).toBe(200);
  }
});
