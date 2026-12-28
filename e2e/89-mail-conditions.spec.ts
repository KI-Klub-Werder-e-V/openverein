import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

// A template can carry a condition with an "else" part; the preview shows what a sample recipient would get.
test('mail template: insert a condition, see the right part in the preview, save it', async ({ page }) => {
  await signIn(page);
  const name = 'Bedingung ' + Date.now();
  expect((await page.request.post('/api/v1/mail-templates', { data: { name, subject: 'Bank', body: 'Hallo {{vorname}}' } })).ok()).toBe(true);
  await page.goto('/einstellungen/email');
  await page.getByRole('listitem').filter({ hasText: name }).getByRole('button', { name: 'Bearbeiten' }).click();
  const dialog = page.getByRole('dialog', { name });
  await dialog.getByRole('textbox', { name: 'Text', exact: true }).focus();
  await page.keyboard.press('Control+End');
  await dialog.getByLabel('Bedingung einfügen').selectOption({ label: 'Im Portal: Bankverbindung ändern' });

  // The club allows bank changes in the portal by default: the preview shows the "if" part only.
  const preview = dialog.frameLocator('iframe');
  await expect(preview.getByText('Text, wenn es zutrifft.')).toBeVisible();
  await expect(preview.getByText('Text, wenn es nicht zutrifft.')).toHaveCount(0);

  const saved = page.waitForResponse((r) => r.url().includes('/api/v1/mail-templates/') && r.request().method() === 'PUT');
  await dialog.locator('form').evaluate((form: HTMLFormElement) => form.requestSubmit());
  const result = await saved;
  expect(result.ok(), await result.text()).toBe(true);
  const html = (await result.json()).bodyHtml as string;
  expect(html).toContain('{{#wenn portal_bank}}');
  expect(html).toContain('{{#sonst}}');
  expect(html).toContain('{{/wenn}}');
});

test('mail template: a broken condition is refused with a clear message', async ({ page }) => {
  await signIn(page);
  const name = 'Kaputt ' + Date.now();
  const response = await page.request.post('/api/v1/mail-templates', { data: { name, subject: 'x', body: 'Hallo {{#wenn portal_bank}} offen' } });
  expect(response.status()).toBe(400);
  expect(await response.text()).toContain('fehlt');
});
