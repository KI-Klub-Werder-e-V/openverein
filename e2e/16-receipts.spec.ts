import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

test('receipts: record a paid receipt with a file, see it in the cash book', async ({ page }) => {
  await signIn(page);
  // Cash first, so the expense from the cash box is allowed.
  const accounts = await (await page.request.get('/api/v1/ledger/accounts')).json();
  const id = (n: string) => accounts.find((a: { number: string }) => a.number === n).id;
  await page.request.post('/api/v1/ledger/bookings', { data: { kind: 'income', date: new Date().toISOString().slice(0, 10), text: 'Kasse Startgeld', moneyAccountId: id('1000'), lines: [{ grossCents: 10000, accountId: id('4400') }] }, headers: { 'idempotency-key': crypto.randomUUID() } });

  await page.goto('/buchhaltung/belege');
  await page.getByRole('button', { name: 'Beleg erfassen' }).click();
  const sheet = page.getByRole('dialog', { name: 'Beleg erfassen' });
  await sheet.locator('input[type=file]').setInputFiles({ name: 'baelle.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 Bälle') });
  await expect(sheet).toContainText('baelle.pdf');
  await sheet.getByLabel('Von (Lieferant)').fill('Sporthaus Lindner');
  await sheet.getByLabel('Betrag brutto').fill('35,90');
  await sheet.getByLabel('Ausgabenkonto').selectOption({ label: '6100 Sportbetrieb und Material' });
  await sheet.getByLabel('Schon bezahlt (wird dann gleich gebucht)').check();
  await sheet.getByLabel('Bezahlt von').selectOption({ label: '1000 Kasse' });
  await sheet.getByRole('button', { name: 'Speichern' }).click();
  await page.getByRole('button', { name: 'bezahlt', exact: true }).click();
  await expect(page.getByRole('row', { name: /Sporthaus Lindner/ })).toContainText('35,90');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: 'dark' });
  const belegHeader = page.getByRole('columnheader', { name: 'Beleg', exact: true });
  await expect(belegHeader).toBeVisible();
  const receiptLink = page.getByRole('row', { name: /Sporthaus Lindner/ }).getByRole('link', { name: /^Beleg ansehen/ });
  await expect(receiptLink).toContainText('Beleg ansehen');
  await expect(receiptLink).toBeInViewport();
  await expect(receiptLink).toHaveAttribute('target', '_blank');
  await expect(receiptLink).toHaveAttribute('href', /^\/api\/v1\/receipts\/[^/]+\/file$/);
  const linkColumn = () => receiptLink.locator('..').evaluate(cell => (cell as HTMLTableCellElement).cellIndex);
  const headerColumn = () => belegHeader.evaluate(cell => (cell as HTMLTableCellElement).cellIndex);
  expect(await linkColumn()).toBe(await headerColumn());
  const fileUrl = await receiptLink.getAttribute('href');

  const response = await page.request.get(fileUrl!);
  expect(response.ok()).toBe(true);
  expect(await response.body()).toEqual(Buffer.from('%PDF-1.4 Bälle'));

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole('link', { name: 'Kassenbuch' }).click();
  await page.getByRole('combobox').first().selectOption({ label: '1000 Kasse' });
  await expect(page.getByRole('table', { name: 'Kassenbuch' })).toContainText('Sporthaus Lindner');
  await expect(receiptLink).toBeVisible();
  await expect(receiptLink).toHaveAttribute('href', fileUrl!);
  expect(await linkColumn()).toBe(await headerColumn());
  const income = page.getByRole('row', { name: /Kasse Startgeld/ });
  await expect(income).toBeVisible();
  await expect(income.getByRole('link')).toHaveCount(0);
  await expect(page.getByRole('table', { name: 'Kassenbuch' })).toContainText('64,10');
});

test('open receipt count follows the receipt from mobile navigation to the tab and clears on void', async ({ page }) => {
  await signIn(page);
  const api = page.request;
  const before = (await (await api.get('/api/v1/overview/counts')).json()).openReceipts;
  const accounts = await (await api.get('/api/v1/ledger/accounts')).json();
  const supplier = 'Badge-Test ' + Date.now();
  const receipt = await api.post('/api/v1/receipts', { data: {
    supplier, receiptDate: new Date().toISOString().slice(0, 10),
    lines: [{ grossCents: 500, accountId: accounts.find((a: { number: string }) => a.number === '6100').id }],
  }, headers: { 'idempotency-key': crypto.randomUUID() } });
  expect(receipt.status()).toBe(201);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: /^Finanzen/ }).click();
  await page.getByRole('dialog').getByRole('link', { name: `Buchhaltung ${before + 1} offen` }).click();
  const tab = page.getByRole('navigation', { name: 'Buchhaltung' }).getByRole('link', { name: /^Belege/ });
  await expect(tab).toHaveAccessibleName(`Belege ${before + 1} offen`);
  await tab.click();
  const row = page.getByRole('row').filter({ hasText: supplier });
  await expect(row).toBeVisible();
  await expect(row.getByRole('link')).toHaveCount(0);
  await page.getByRole('button', { name: `Beleg von ${supplier} ungültig machen` }).click();
  await page.getByLabel('Grund', { exact: true }).fill('Test abgeschlossen');
  await page.getByRole('button', { name: 'Ungültig machen', exact: true }).click();
  await expect(tab).toHaveAccessibleName(before ? `Belege ${before} offen` : 'Belege');
});
