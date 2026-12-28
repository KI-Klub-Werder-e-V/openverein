import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

test('member list: add, reorder and export columns (#164)', async ({ page }) => {
  await signIn(page);
  const headers = () => ({ 'idempotency-key': randomUUID() });
  await page.request.post('/api/v1/members', { headers: headers(), data: { firstName: 'Spalte', lastName: 'Spaltenprobe', email: 'spalte@example.org', phone: '0331 9876', joinDate: '2025-01-01' } });

  await page.goto('/mitglieder?q=Spaltenprobe');
  const table = page.getByRole('table', { name: 'Mitglieder' });
  await expect(table).toContainText('Spaltenprobe, Spalte');
  await page.getByText('Spalten', { exact: true }).click();
  const picker = page.getByRole('group', { name: 'Spalten' });
  await picker.getByRole('checkbox', { name: 'E-Mail' }).check();
  await picker.getByRole('checkbox', { name: 'Telefon' }).check();
  await expect(table).toContainText('spalte@example.org');
  await expect(table).toContainText('0331 9876');
  // Telefon is last; moving it forward puts it before E-Mail.
  await picker.getByRole('button', { name: 'Telefon nach vorn' }).click();
  const heads = await table.getByRole('columnheader').allTextContents();
  expect(heads.indexOf('Telefon')).toBeLessThan(heads.indexOf('E-Mail'));

  await page.getByText('Importieren, exportieren').click();
  const href = await page.getByRole('link', { name: 'Tabelle (CSV), diese Spalten' }).getAttribute('href');
  expect(href).toContain('columns=');
  const csv = await (await page.request.get(href!)).text();
  const [head, row] = csv.replace(/^\uFEFF/, '').split('\r\n');
  expect(head!.indexOf('Telefon')).toBeLessThan(head!.indexOf('E-Mail'));
  expect(row).toContain('spalte@example.org');
});

test('former members: show the exit reason as an optional column', async ({ page }) => {
  await signIn(page);
  const created = await page.request.post('/api/v1/members', { data: { firstName: 'Ina', lastName: 'Austrittsprobe', joinDate: '2020-01-01' } });
  expect(created.status()).toBe(201);
  const resigned = await page.request.post(`/api/v1/members/${(await created.json()).id}/resign`, { data: {
    noticeDate: '2024-11-01', exitDate: '2024-12-31', exitReason: 'Verstorben',
  } });
  expect(resigned.ok()).toBe(true);
  await page.goto('/mitglieder?ansicht=former&q=Austrittsprobe');
  const table = page.getByRole('table', { name: 'Mitglieder' });
  await expect(table).toContainText('Austrittsprobe');
  await expect(table.getByRole('columnheader', { name: 'Austrittsgrund' })).toHaveCount(0);
  await page.getByText('Spalten', { exact: true }).click();
  await page.getByRole('checkbox', { name: 'Austrittsgrund' }).check();
  await expect(table.getByRole('row', { name: /Austrittsprobe/ })).toContainText('Verstorben');
});
