import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

// #243: a member billed for two periods gets both lines grouped and a sum row.
test('fee run preview shows a sum per member with several periods', async ({ page }) => {
  await signIn(page);
  const member = await (await page.request.post('/api/v1/members', { data: { firstName: 'Paula', lastName: 'Perioden', joinDate: '2025-01-01', street: 'Am Hang 2', postalCode: '12345', city: 'Musterstadt' } })).json();

  const api = (path: string, data: object, method: 'post' | 'patch' = 'post') => page.request[method](`/api/v1${path}`, { data });
  const plan = await (await api('/fee-plans', { name: 'Jahresbeitrag Summe', version: { validFrom: '2025-01-01', amountCents: 5000, intervalMonths: 12 } })).json();
  await api(`/members/${member.id}/payment-method`, { paymentMethod: 'transfer' }, 'patch');
  expect((await api(`/members/${member.id}/fee-assignments`, { feePlanId: plan.id, validFrom: '2025-01-01' })).status()).toBe(201);

  await page.goto('/beitraege/laeufe');
  await page.getByLabel('Abrechnen bis (Stichtag)').fill('2026-12-31');
  await page.getByRole('button', { name: 'Vorschau erstellen' }).click();
  const sum = page.getByRole('table', { name: 'Vorschau' }).getByRole('row', { name: /Summe Perioden, Paula/ });
  await expect(sum).toContainText('(2 Positionen)');
  await expect(sum).toContainText('100,00 €');
  await page.getByRole('checkbox', { name: /Perioden, Paula: .*2025.* berechnen/ }).uncheck();
  await expect(sum).toContainText('(1 Position)');
  await expect(sum).toContainText('50,00 €');
});
