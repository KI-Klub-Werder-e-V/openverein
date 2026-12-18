import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

// Issue #229: a mandate taken over without the date of its last debit gets that date from the member sheet.
test('mandate: enter the date of the last debit, refuse a date before the signature', async ({ page }) => {
  await signIn(page);
  const h = () => ({ 'idempotency-key': randomUUID() });
  const code = Date.now().toString(36).slice(-5);
  await page.request.patch('/api/v1/organization', { headers: { 'if-match': '*' }, data: { creditorId: 'DE98ZZZ09999999999', iban: 'DE89370400440532013000' } });
  const member = await (await page.request.post('/api/v1/members', { headers: h(), data: { firstName: 'Lea', lastName: `Lastlauf${code}`, joinDate: '2020-01-01' } })).json();

  await page.goto(`/mitglieder/${member.id}`);
  const sheet = page.getByRole('dialog', { name: `Lastlauf${code}, Lea` });
  await sheet.getByRole('tab', { name: 'Beiträge' }).click();
  await sheet.getByRole('button', { name: 'Mandat erfassen' }).click();
  await sheet.getByLabel('IBAN').fill('DE02 1203 0000 0000 2020 51');
  await sheet.getByLabel('Datum auf dem Mandat').fill('2021-01-15');
  await sheet.getByRole('button', { name: 'Mandat speichern' }).click();
  const mandate = sheet.getByRole('region', { name: 'SEPA-Lastschriftmandat' });
  await expect(mandate).toContainText('Aktiv');

  // Before the signature: refused, and the form says why.
  await mandate.getByRole('button', { name: 'Letzte Lastschrift eintragen' }).click();
  await mandate.getByLabel('Datum der letzten Lastschrift').fill('2020-06-01');
  await mandate.getByRole('button', { name: 'Speichern' }).click();
  await expect(mandate.getByText('Das Datum liegt vor der Unterschrift des Mandats.')).toBeVisible();

  // A real date: saved, the form closes and the sheet shows it.
  await mandate.getByLabel('Datum der letzten Lastschrift').fill('2024-03-01');
  await mandate.getByRole('button', { name: 'Speichern' }).click();
  await expect(mandate.getByRole('button', { name: 'Speichern' })).toHaveCount(0);
  await expect(mandate).toContainText('zuletzt 01.03.2024');
  await expect(mandate.getByRole('button', { name: 'Letzte Lastschrift eintragen' })).toHaveCount(0);
});
