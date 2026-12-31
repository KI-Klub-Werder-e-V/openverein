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
