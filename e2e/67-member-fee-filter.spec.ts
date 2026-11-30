import { expect, test, type Page } from '@playwright/test';
import { signIn } from './helpers.ts';

const filterByFee = async (page: Page, option: string) => {
  await page.getByRole('button', { name: /^Filter/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Filter' });
  await sheet.getByLabel('Beitragspflicht').selectOption({ label: option });
  await sheet.getByRole('button', { name: 'Anwenden' }).click();
};

test('member list: filter by fee liability and by a specific fee plan', async ({ page }) => {
  await signIn(page);
  const planRes = await page.request.post('/api/v1/fee-plans', { data: { name: 'Erwachsene', version: { validFrom: '2020-01-01', amountCents: 12000, intervalMonths: 12 } } });
  expect(planRes.status(), await planRes.text()).toBe(201);
  const plan = await planRes.json();
  const add = async (lastName: string) => {
    const res = await page.request.post('/api/v1/members', { data: { firstName: 'Fritz', lastName, joinDate: '2024-01-01' } });
    expect(res.status(), await res.text()).toBe(201);
    return (await res.json()).id as string;
  };
  const liable = await add('Beitragja');
  await add('Beitragnein');
  const assignRes = await page.request.post(`/api/v1/members/${liable}/fee-assignments`, { data: { feePlanId: plan.id, validFrom: '2024-01-01' } });
  expect(assignRes.status(), await assignRes.text()).toBe(201);

  const table = page.getByRole('table', { name: 'Mitglieder' });
  await page.goto('/mitglieder?q=Beitrag');
  await expect(table).toContainText('Beitragja, Fritz');
  await expect(table).toContainText('Beitragnein, Fritz');

  await filterByFee(page, 'beitragspflichtig (Beitrag fällig)');
  await expect(page).toHaveURL(/beitrag=active/);
  await expect(page.getByRole('button', { name: 'Filter (1)' })).toBeVisible();
  await expect(table).toContainText('Beitragja, Fritz');
  await expect(table).not.toContainText('Beitragnein');

  await filterByFee(page, 'beitragsfrei (kein Beitrag fällig)');
  await expect(table).toContainText('Beitragnein, Fritz');
  await expect(table).not.toContainText('Beitragja');

  await filterByFee(page, 'Erwachsene');
  await expect(table).toContainText('Beitragja, Fritz');
  await expect(table).not.toContainText('Beitragnein');
});
