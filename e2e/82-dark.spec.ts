import { expect, test, type Page } from '@playwright/test';
import { signIn } from './helpers.ts';

const background = (page: Page, selector = 'body') => page.locator(selector).first().evaluate((el) => getComputedStyle(el).backgroundColor);
const LIGHT = 'rgb(241, 243, 244)';
const DARK = 'rgb(14, 21, 29)';

test('dark design follows the system, can be switched and is remembered on this device', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await signIn(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(await background(page)).toBe(DARK);

  // Own choice against the system; survives a reload.
  await page.getByRole('button', { name: 'Helles Design' }).click();
  expect(await background(page)).toBe(LIGHT);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Dunkles Design' })).toBeVisible();
  expect(await background(page)).toBe(LIGHT);

  // Back to what the system has: the app follows the system again.
  await page.getByRole('button', { name: 'Dunkles Design' }).click();
  expect(await background(page)).toBe(DARK);
  await page.emulateMedia({ colorScheme: 'light' });
  expect(await background(page)).toBe(LIGHT);
  await expect(page.getByRole('button', { name: 'Dunkles Design' })).toBeVisible();

  // Printed pages are always light, also with the dark design chosen.
  await page.getByRole('button', { name: 'Dunkles Design' }).click();
  expect(await background(page)).toBe(DARK);
  await page.emulateMedia({ colorScheme: 'light', media: 'print' });
  expect(await background(page)).toBe(LIGHT);
});

test('dark design: a signature stays dark ink on white paper, the embedded calendar stays light', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/anmelden');
  await expect(page.getByRole('heading', { name: 'Anmelden' })).toBeVisible();
  const pad = await page.evaluate(() => {
    const el = Object.assign(document.createElement('div'), { className: 'sig-pad' });
    el.append(document.createElement('canvas'));
    document.body.append(el);
    return [getComputedStyle(el).backgroundColor, getComputedStyle(el.firstElementChild!).color];
  });
  expect(pad).toEqual(['rgb(255, 255, 255)', 'rgb(20, 32, 46)']);
  await page.evaluate(() => localStorage.setItem('ov.theme', 'dark'));
  await page.goto('/widget/termine/00000000-0000-0000-0000-000000000000');
  await expect(page.locator('.widget')).toBeVisible();
  expect(await background(page)).toBe(LIGHT);
});
