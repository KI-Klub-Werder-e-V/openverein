import { readFile } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';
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

test('personalisiert Briefe ohne E-Mail und lädt Einzelbrief und Stapel aus demselben Entwurf', async ({ page }) => {
  await signIn(page);
  const address = { street: 'Uferweg 5', postalCode: '14542', city: 'Werder' };
  const sender = await page.request.patch('/api/v1/organization', { headers: { 'if-match': '*' }, data: address });
  expect(sender.ok(), await sender.text()).toBe(true);
  const group = await (await page.request.post('/api/v1/groups', { data: { name: 'Briefgruppe', shortCode: 'BRF' } })).json();
  for (const lastName of ['Adler', 'Bär', 'Fehlt']) {
    const member = await page.request.post('/api/v1/members', { data: {
      firstName: 'Lina', lastName, joinDate: '2024-01-01', groupIds: [group.id], ...(lastName === 'Fehlt' ? {} : address),
    } });
    expect(member.ok(), await member.text()).toBe(true);
  }
  await page.goto('/kommunikation');
  await page.getByRole('button', { name: 'Eine Gruppe' }).click();
  await page.getByRole('combobox', { name: 'Gruppe' }).selectOption(group.id);
  await page.getByLabel('Betreff').fill('Einladung für {{name}}');
  await expect(page.getByRole('button', { name: 'An 0 senden' })).toBeDisabled();
  await page.getByRole('button', { name: 'Brief als PDF' }).click();
  const dialog = page.getByRole('dialog', { name: 'Briefvorschau' });
  await dialog.getByText('1 ausgelassen').click();
  await expect(dialog.getByText(/Lina Fehlt.*Anschrift unvollständig/)).toBeVisible();
  const frame = dialog.locator('iframe');
  await expect(frame).toHaveAttribute('src', /^blob:/);
  const before = await frame.getAttribute('src');
  await dialog.getByLabel('Vorschau für').selectOption({ index: 1 });
  await expect(frame).toHaveAttribute('src', /^blob:/);
  await expect(frame).not.toHaveAttribute('src', before!);
  for (const action of [dialog.getByText('Einzelbrief herunterladen'), dialog.getByText('Alle 2 Briefe herunterladen')]) {
    const pending = page.waitForEvent('download');
    await action.click();
    const download = await pending;
    expect(download.suggestedFilename()).toMatch(/\.pdf$/);
    expect(await download.failure()).toBeNull();
  }
  await dialog.getByLabel('Schließen').click();
  await expect(page.getByLabel('Betreff')).toHaveValue('Einladung für {{name}}');
});

test('erstellt beim Gruppenversand automatisch genau vier Briefe und wiederholt nur den PDF-Abruf', async ({ page }) => {
  await signIn(page);
  const address = { street: 'Am Markt 1', postalCode: '14542', city: 'Werder' };
  expect((await page.request.patch('/api/v1/organization', { headers: { 'if-match': '*' }, data: address })).ok()).toBe(true);
  const group = await (await page.request.post('/api/v1/groups', { data: { name: 'Gemischte Gruppe', shortCode: 'MIX' } })).json();
  const ids: string[] = [];
  for (const lastName of ['Adler', 'Bär', 'Dachs', 'Fuchs', 'Mail', 'Doppelt']) {
    const email = ids.length < 4 ? null : 'gruppe@example.org';
    const result = await page.request.post('/api/v1/members', { data: {
      firstName: 'Lina', lastName, joinDate: '2024-01-01', groupIds: [group.id], email, ...address,
    } });
    expect(result.ok(), await result.text()).toBe(true);
    ids.push((await result.json()).id);
  }
  let sends = 0;
  page.on('request', (req) => { if (req.method() === 'POST' && req.url().endsWith('/api/v1/messages')) sends++; });
  await page.route('**/api/v1/messages/letters.pdf', (route) => route.fulfill({ status: 500, json: { title: 'PDF-Fehler' } }), { times: 1 });
  await page.goto('/kommunikation');
  await page.getByRole('button', { name: 'Eine Gruppe' }).click();
  await page.getByRole('combobox', { name: 'Gruppe' }).selectOption(group.id);
  await expect(page.getByText('4 Mitglieder haben keine E-Mail-Adresse.')).toBeVisible();
  await expect(page.getByText(/automatisch ein PDF mit 4 Briefen/)).toBeVisible();
  await page.getByLabel('Betreff').fill('Training für {{vorname}}');
  await page.getByRole('button', { name: 'An 1 senden' }).click();
  await page.getByRole('button', { name: 'Ja, senden' }).click();
  await expect(page.getByRole('button', { name: 'Nur PDF erneut erstellen' })).toBeVisible();
  const pdf = page.waitForRequest('**/api/v1/messages/letters.pdf');
  await page.getByRole('button', { name: 'Nur PDF erneut erstellen' }).click();
  const request = (await pdf).postDataJSON();
  expect(request.subject).toBe('Training für {{vorname}}');
  expect(request.onlyWithoutEmail).toBe(true);
  expect(request.memberIds.sort()).toEqual(ids.slice(0, 4).sort());
  const pending = page.waitForEvent('download');
  await page.getByRole('link', { name: '4 Briefe als PDF herunterladen' }).click();
  expect(await (await pending).failure()).toBeNull();
  await page.getByRole('button', { name: 'Ausblenden', exact: true }).click();
  await page.reload();
  const row = page.getByRole('table', { name: 'Gesendete E-Mails' }).getByRole('row', { name: /Training für/ });
  await expect(row).toContainText('4 Briefe');
  await row.click();
  await page.getByRole('button', { name: '4 Briefe ansehen und herunterladen' }).click();
  const preview = page.getByRole('dialog', { name: 'Briefvorschau' });
  await expect(preview.locator('iframe')).toHaveAttribute('src', /^blob:/);
  const again = page.waitForEvent('download');
  await preview.getByRole('button', { name: 'Alle 4 Briefe herunterladen' }).click();
  const document = await PDFDocument.load(await readFile(await (await again).path()));
  expect(document.getPageCount()).toBe(4);
  expect(sends).toBe(1);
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
