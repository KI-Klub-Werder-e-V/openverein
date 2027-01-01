import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

test('honours: an anniversary is honoured and recorded for the year', async ({ page }) => {
  await signIn(page);
  const year = new Date().getFullYear();
  await page.request.post('/api/v1/members', { headers: { 'idempotency-key': randomUUID() }, data: { firstName: 'Hanna', lastName: 'Treue', joinDate: `${year - 25}-03-01` } });
  await page.goto(`/mitglieder/ehrungen?jahr=${year}`);
  await page.getByRole('list', { name: 'Vereinsjubiläen' }).getByRole('listitem').filter({ hasText: 'Treue' }).getByRole('button', { name: 'Ehrung eintragen' }).click();
  const form = page.getByRole('form', { name: 'Ehrung eintragen' });
  await expect(form.getByLabel('Ehrung')).toHaveValue('Ehrennadel 25 Jahre');
  await form.getByRole('button', { name: 'Eintragen' }).click();
  await expect(page.getByRole('list', { name: `Verliehen ${year}` })).toContainText('Ehrennadel 25 Jahre');
});

test('honours: configure, validate and clear the minimum age', async ({ page }) => {
  await signIn(page);
  const year = new Date().getFullYear();
  for (const data of [
    { lastName: 'Altersgrenze', birthDate: `${year - 39}-06-15`, joinDate: `${year - 29}-03-01` },
    { lastName: 'OhneGeburtstag', joinDate: `${year - 25}-03-01` },
    { kind: 'organisation', companyName: 'Fördergesellschaft', joinDate: `${year - 25}-03-01` },
  ]) {
    expect((await page.request.post('/api/v1/members', { headers: { 'idempotency-key': randomUUID() }, data })).ok()).toBe(true);
  }
  await page.goto('/einstellungen/aufnahme');
  const age = page.getByLabel('Mindestalter für Mitgliedschaftsjubiläen');
  const save = page.getByRole('button', { name: 'Mindestalter speichern' });
  await expect(age).toHaveValue('');
  for (const invalid of ['-1', '14.5', '121']) {
    await age.fill(invalid);
    await save.click();
    expect(await age.evaluate((input: HTMLInputElement) => input.validity.valid)).toBe(false);
  }
  await age.fill('14');
  await save.click();
  await expect(page.getByText('Gespeichert.', { exact: true })).toBeVisible();
  await page.goto(`/mitglieder/ehrungen?jahr=${year}&jubilaeen=25`);
  await expect(page.getByText(/ab einem Alter von 14 Jahren/)).toBeVisible();
  await page.getByText(/Jubiläum nicht berechenbar/).click();
  await expect(page.getByRole('link', { name: 'OhneGeburtstag' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Fördergesellschaft' })).toBeVisible();
  const list = page.getByRole('list', { name: 'Vereinsjubiläen' });
  const row = list.getByRole('listitem').filter({ hasText: 'Altersgrenze' });
  await expect(list).not.toContainText('Fördergesellschaft');
  await expect(row).toContainText('15.06.');
  await row.getByRole('button', { name: 'Ehrung eintragen' }).click();
  await expect(page.getByLabel('Verliehen am')).toHaveValue(`${year}-06-15`);
  await page.emulateMedia({ media: 'print' });
  await expect(row).toBeVisible();
  await page.emulateMedia({ media: 'screen' });
  await page.goto('/einstellungen/aufnahme');
  await expect(age).toHaveValue('14');
  await age.fill('');
  await save.click();
  await expect(page.getByText('Gespeichert.', { exact: true })).toBeVisible();
  await page.goto('/mitglieder/ehrungen');
  await expect(list).toContainText('OhneGeburtstag');
  await expect(list).toContainText('Fördergesellschaft');
  await expect(list).not.toContainText('Altersgrenze');
});
