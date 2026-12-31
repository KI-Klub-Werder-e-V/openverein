import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

test('a fee run can override cash documents without changing club settings', async ({ page }) => {
  await signIn(page);
  const post = async (path: string, data: object) => {
    const response = await page.request.post('/api/v1' + path, { data });
    expect(response.ok(), await response.text()).toBe(true);
    return response.json();
  };
  const m = await post('/members', { firstName: 'Anja', lastName: 'Barzahlung', joinDate: '2021-01-01' });
  await page.request.patch(`/api/v1/members/${m.id}/payment-method`, { data: { paymentMethod: 'cash' } });
  const plan = await post('/fee-plans', { name: 'Beitrag ohne Dokument', version: { validFrom: '2021-01-01', amountCents: 5000, intervalMonths: 12 } });
  await post(`/members/${m.id}/fee-assignments`, { feePlanId: plan.id, validFrom: '2021-01-01' });
  const preview = await post('/fee-runs', { until: '2021-12-31' });
  await page.goto('/beitraege/laeufe/' + preview.id);
  await page.getByRole('combobox', { name: 'Bar', exact: true }).selectOption('none');
  await expect(page.getByText(/Kein externes Dokument · 1/)).toBeVisible();
  await page.getByRole('button', { name: '1 Forderung über 50,00 € buchen' }).click();
  await page.getByRole('link', { name: 'Forderungen ansehen' }).click();
  await page.getByText('Anja Barzahlung').click();
  const dialog = page.getByRole('dialog', { name: /Beitragsforderung ohne Dokument B-/ });
  await expect(dialog.getByRole('button', { name: 'Zahlung erfassen' })).toBeVisible();
  await expect(dialog.getByRole('link', { name: 'PDF' })).toHaveCount(0);
  expect((await (await page.request.get('/api/v1/organization')).json()).feeDocuments.cash).toBe('invoice');
});

test('club can preview, customize and restore both fee mail templates', async ({ page }) => {
  await signIn(page);
  await page.goto('/einstellungen/email');
  for (const name of ['Beitragsmitteilung', 'SEPA-Lastschriftankündigung']) {
    const row = page.getByRole('listitem').filter({ has: page.getByText(name, { exact: true }) });
    const dialog = page.getByRole('dialog', { name, exact: true });
    await row.getByRole('button', { name: 'Bearbeiten' }).click();
    const text = dialog.frameLocator('iframe').locator('body');
    await expect(text).toContainText('01.01.2027–31.12.2027');
    if (name === 'Beitragsmitteilung') {
      await expect(text).toContainText('15.03.2027');
      await expect(dialog.locator('option[value="einzugsdatum"]')).toHaveCount(0);
    } else {
      await expect(text).toContainText('16.03.2027');
      await expect(text).toContainText('1001-1');
    }
    await dialog.getByLabel('Betreff').fill('Beitrag für {{vorname}}');
    await expect(dialog.getByText('Beitrag für Mia')).toBeVisible();
    await dialog.getByRole('button', { name: 'Speichern' }).click();
    await expect(row).toContainText('angepasst');
    await row.getByRole('button', { name: 'Bearbeiten' }).click();
    await dialog.getByRole('button', { name: 'Auf Standard zurücksetzen' }).click();
    await expect(row).toContainText('Standard');
  }
});

test('bulk notice confirmation sends only explicitly selected amounts and mandates', async ({ page }) => {
  await signIn(page);
  const claims = [1, 2, 3].map(i => ({
    invoiceId: crypto.randomUUID(), number: 'B-' + String(i).padStart(12, '0'), recipientName: 'Person ' + i,
    memberId: null, dueDate: '2027-01-01', openCents: 5000 * i, kind: 'membership', mandateReference: 'M' + i,
    requiresConfirmation: true, plannedDate: null, collectFrom: null, readiness: 'no_prenotification',
  }));
  await page.route('**/api/v1/collection-runs/candidates?*', route => route.fulfill({ json: claims }));
  await page.route('**/api/v1/collection-runs/confirm-notice', route => route.fulfill({ json: { confirmed: true } }));
  await page.goto('/bank/lastschriften');
  const bulk = page.locator('details').filter({ hasText: 'Externen Versand gesammelt bestätigen' });
  await bulk.locator('summary').click();
  await bulk.getByLabel(/Person 1/).check();
  await bulk.getByLabel(/Person 3/).check();
  await bulk.getByLabel('Versandt am').fill('2027-01-01');
  await bulk.getByLabel('Angekündigter Einzug').fill('2027-02-01');
  const request = page.waitForRequest('**/api/v1/collection-runs/confirm-notice');
  await bulk.getByRole('button', { name: 'Versand bestätigen' }).click();
  expect((await request).postDataJSON()).toEqual({
    sentOn: '2027-01-01', collectionDate: '2027-02-01',
    items: [claims[0]!, claims[2]!].map(c => ({ invoiceId: c.invoiceId, amountCents: c.openCents, mandateReference: c.mandateReference })),
  });
});
