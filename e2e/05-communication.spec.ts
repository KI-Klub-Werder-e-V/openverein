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
