import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

test('communication: write to all members with a placeholder and watch the delivery', async ({ page }) => {
  await signIn(page);
  const group = await (await page.request.post('/api/v1/groups', { data: { name: 'Chor', shortCode: 'CHR' } })).json();
  await page.request.post('/api/v1/members', { data: { firstName: 'Mia', lastName: 'Mail', email: 'mia.mail@example.org', joinDate: '2024-01-01', groupIds: [group.id] } });
  await page.request.post('/api/v1/members', { data: { firstName: 'Otto', lastName: 'Ohne', joinDate: '2024-01-01', groupIds: [group.id] } });
  await page.goto(`/gruppen/${group.id}`);
  await page.getByRole('link', { name: 'E-Mail an die Gruppe' }).click();
  await expect(page.getByText('1 ausgelassen')).toBeVisible();
  await page.getByLabel('Betreff').fill('Training fällt aus, {{vorname}}');
  await expect(page.getByRole('complementary', { name: 'Vorschau' }).getByText('Training fällt aus, Mia')).toBeVisible();
  await page.getByRole('button', { name: 'An 1 senden' }).click();
  await page.getByRole('button', { name: 'Ja, senden' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Unterwegs an 1' })).toBeVisible();
  const row = page.getByRole('table', { name: 'Gesendete E-Mails' }).getByRole('row', { name: /Training fällt aus/ });
  await expect(row).toContainText('1 / 1', { timeout: 15_000 });
  await row.click();
  await expect(page.getByRole('dialog').getByText('Zugestellt an den Mailserver')).toBeVisible();
});

test('formatiert eine Vorlage und lädt sie mit intaktem Platzhalter in die Kommunikation', async ({ page }) => {
  await signIn(page);
  const name = 'Formatprobe ' + Date.now();
  const created = await page.request.post('/api/v1/mail-templates', { data: { name, subject: 'Vereinsabend', body: 'Hallo {{vorname}}' } });
  expect(created.ok()).toBe(true);
  await page.goto('/einstellungen/email');
  await page.getByRole('listitem').filter({ hasText: name }).getByRole('button', { name: 'Bearbeiten' }).click();
  const dialog = page.getByRole('dialog', { name });
  const textbox = dialog.getByRole('textbox', { name: 'Text', exact: true });
  await textbox.focus();
  await page.keyboard.press('Control+a');
  await dialog.getByRole('button', { name: 'Fett', exact: true }).click();
  await expect(dialog.frameLocator('iframe').locator('strong')).toHaveText('Hallo Mia');
  const saved = page.waitForResponse((response) => response.url().includes('/api/v1/mail-templates/') && response.request().method() === 'PUT');
  await dialog.locator('form').evaluate((form: HTMLFormElement) => form.requestSubmit());
  const result = await saved;
  expect(result.ok(), await result.text()).toBe(true);
  expect((await result.json()).bodyHtml).toContain('<strong>');
  await expect(dialog).toBeHidden();
  await page.goto('/kommunikation');
  await page.getByLabel('Vorlage', { exact: true }).selectOption({ label: name });
  await expect(page.locator('#body strong')).toHaveText('Hallo {{vorname}}');
});

test('Kommunikation behält Zeilen und Leerzeilen in der persönlichen Vorschau', async ({ page }) => {
  await signIn(page);
  await page.goto('/kommunikation');
  const editor = page.locator('#body.mail-edit');
  await editor.press('Control+a');
  await page.keyboard.insertText('Hallo {{vorname}},');
  await editor.press('Enter');
  await page.keyboard.insertText('wie geht es dir?');
  await editor.press('Enter');
  await page.keyboard.insertText('Viele Grüße');
  await editor.press('Shift+Enter');
  await page.keyboard.insertText('{{verein}}');
  await editor.press('Enter');
  await editor.press('Enter');
  await page.keyboard.insertText('Absatz');
  for (let i = 0; i < 3; i++) await editor.press('Enter');
  await page.keyboard.insertText('Ende');
  const preview = page.frameLocator('.compose-preview iframe').locator('body');
  await expect(preview).toContainText('Ende');
  expect(await preview.innerText()).toMatch(/^Hallo [^\n]+,\nwie geht es dir\?\nViele Grüße\n[^\n]+\n\nAbsatz\n\n\nEnde$/);
  await expect(preview.locator('br')).toHaveCount(8);
  await expect(preview).not.toContainText('{{');
});

test('Die Vorschau wächst und schrumpft mit dem Textfeld', async ({ page }) => {
  await signIn(page);
  await page.setViewportSize({ width: 1280, height: 960 });
  const editor = page.locator('#body.mail-edit');
  const frame = page.locator('.compose-preview iframe');
  const errors: Error[] = [];
  page.on('pageerror', error => errors.push(error));
  for (let attempt = 0; attempt < 3; attempt++) {
    await page.goto('/kommunikation');
    await expect(editor).toBeVisible();
    expect(errors).toEqual([]);
  }
  const initial = await frame.evaluate(el => el.clientHeight);
  const minimum = await editor.evaluate(el => el.clientHeight);
  await editor.press('Control+End');
  for (let i = 0; i < 8; i++) await editor.press('Enter');
  const growth = await editor.evaluate(el => el.clientHeight) - minimum;
  expect(growth).toBeGreaterThan(0);
  await expect.poll(() => frame.evaluate(el => el.clientHeight)).toBe(initial + growth);
  await editor.press('Control+a');
  await page.keyboard.insertText('Kurz');
  await expect.poll(() => frame.evaluate(el => el.clientHeight)).toBe(initial);
});

test('Lange Mail bleibt auf großen und kleinen Bildschirmen innerhalb der Vorschau scrollbar', async ({ page }) => {
  await signIn(page);
  const name = 'Lange Vorschau ' + Date.now();
  const body = Array.from({ length: 80 }, (_, i) => 'Zeile ' + (i + 1)).join('\n');
  expect((await page.request.post('/api/v1/mail-templates', { data: { name, subject: name, body } })).ok()).toBe(true);
  await page.goto('/kommunikation');
  await page.getByLabel('Vorlage', { exact: true }).selectOption({ label: name });
  const frame = page.locator('.compose-preview iframe');
  const content = frame.contentFrame().locator('body');
  await expect(content).toContainText('Zeile 80');
  let previous = 0;
  for (const [width, height] of [[320, 568], [360, 640], [1280, 960]] as const) {
    await page.setViewportSize({ width, height });
    const h = await frame.evaluate(el => el.clientHeight);
    expect(h).toBeGreaterThan(Math.max(previous, 256));
    expect(h).toBeLessThan(height);
    previous = h;
    expect(await content.evaluate(() => {
      window.scrollTo(0, document.body.scrollHeight);
      return window.scrollY;
    })).toBeGreaterThan(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.locator('.compose-form .actions-row').first().scrollIntoViewIfNeeded();
    await expect(page.locator('.compose-form .actions-row').first()).toBeInViewport();
  }
});

test('Nach dem Öffnen bleiben Absätze und harte Umbrüche getrennt formatierbar', async ({ page }) => {
  await signIn(page);
  const name = 'Absatzprobe ' + Date.now();
  const bodyHtml = '<p>Hallo</p><p>{{#wenn portal}}</p><h2>Info</h2><p>{{#sonst}}</p>'
    + '<ul><li><p>Post</p></li></ul><p>{{/wenn}}</p><p>Gruß</p>';
  expect((await page.request.post('/api/v1/mail-templates', { data: { name, subject: name, body: 'Hallo', bodyHtml } })).ok()).toBe(true);
  await page.goto('/einstellungen/email');
  const open = page.getByRole('listitem').filter({ hasText: name }).getByRole('button', { name: 'Bearbeiten' });
  await open.click();
  const dialog = page.getByRole('dialog', { name });
  const editor = dialog.getByRole('textbox', { name: 'Text', exact: true });
  await editor.press('Control+End');
  await editor.press('Enter');
  await page.keyboard.insertText('B');
  await editor.press('Shift+Enter');
  await page.keyboard.insertText('C');
  await dialog.locator('form').evaluate((form: HTMLFormElement) => form.requestSubmit());
  await expect(dialog).toBeHidden();
  await open.click();
  await editor.press('Control+End');
  await dialog.getByRole('button', { name: 'Überschrift', exact: true }).click();
  await expect(editor.locator('h2')).toHaveText(['Info', 'BC']);
  await expect(editor.locator('h2 br')).toHaveCount(1);
  await expect(editor.locator('p').filter({ hasText: 'Gruß' })).toHaveCount(1);
});
