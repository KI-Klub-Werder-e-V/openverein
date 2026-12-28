import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

// A small button behind e-mail and phone in the member sheet copies the value to the clipboard.
test('member sheet: copy e-mail and phone', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await signIn(page);
  const code = Date.now().toString(36).slice(-5);
  const member = await (await page.request.post('/api/v1/members', {
    headers: { 'idempotency-key': randomUUID() },
    data: { firstName: 'Kai', lastName: `Kopie${code}`, joinDate: '2024-01-01', email: `kai.${code}@example.org`, phone: '+49 30 1234 5678' },
  })).json();

  await page.goto(`/mitglieder/${member.id}`);
  const sheet = page.getByRole('dialog', { name: `Kopie${code}, Kai` });
  await sheet.getByRole('button', { name: 'E-Mail kopieren' }).click();
  await expect(sheet.getByRole('status').filter({ hasText: 'E-Mail kopiert.' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`kai.${code}@example.org`);

  // The phone number is copied as it is written, not cleaned for tel: links.
  await sheet.getByRole('button', { name: 'Telefon kopieren' }).click();
  await expect(sheet.getByRole('status').filter({ hasText: 'Telefon kopiert.' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('+49 30 1234 5678');
});

test('member sheet: no copy button without a value, and a failed copy says so', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('denied')) } }));
  await signIn(page);
  const code = Date.now().toString(36).slice(-5);
  const headers = () => ({ 'idempotency-key': randomUUID() });
  const bare = await (await page.request.post('/api/v1/members', { headers: headers(), data: { firstName: 'Nora', lastName: `Ohne${code}`, joinDate: '2024-01-01' } })).json();
  await page.goto(`/mitglieder/${bare.id}`);
  const sheet = page.getByRole('dialog', { name: `Ohne${code}, Nora` });
  await expect(sheet.getByText('Aktiv', { exact: true })).toBeVisible();
  await expect(sheet.locator('dt', { hasText: 'E-Mail' })).toBeVisible();
  await expect(sheet.getByRole('button', { name: /kopieren$/ })).toHaveCount(0);

  const full = await (await page.request.post('/api/v1/members', { headers: headers(), data: { firstName: 'Fritz', lastName: `Mit${code}`, joinDate: '2024-01-01', email: `fritz.${code}@example.org` } })).json();
  await page.goto(`/mitglieder/${full.id}`);
  const sheet2 = page.getByRole('dialog', { name: `Mit${code}, Fritz` });
  await sheet2.getByRole('button', { name: 'E-Mail kopieren' }).click();
  await expect(sheet2.getByRole('status').filter({ hasText: 'Kopieren geht hier nicht' })).toBeVisible();
});
