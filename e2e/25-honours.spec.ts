import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

test('honours: a 25-year member is listed and can be greeted by e-mail', async ({ page }) => {
  await signIn(page);
  const year = new Date().getFullYear();
  await page.request.post('/api/v1/members', { headers: { 'idempotency-key': randomUUID() }, data: { firstName: 'Hilde', lastName: 'Jubilar', email: 'hilde@example.org', joinDate: `${year - 25}-03-10` } });
  await page.goto('/mitglieder');
  await page.getByRole('link', { name: 'Auswertungen' }).click();
  await page.getByRole('navigation', { name: 'Auswertungen' }).getByRole('link', { name: 'Ehrungen' }).click();
  const list = page.getByRole('list', { name: 'Vereinsjubiläen' });
  await expect(list).toContainText('Jubilar, Hilde');
  await expect(list).toContainText('25 Jahre Mitglied');
  await page.getByRole('button', { name: /E-Mail an alle/ }).first().click();
  await expect(page).toHaveURL(/\/kommunikation$/);
});

test('honours: save selected milestones, apply them in another year and address the filtered list', async ({ page }) => {
  await signIn(page);
  const year = new Date().getFullYear();
  for (const [name, years] of [['Silber', 25], ['Gold', 50], ['Zehn', 10], ['NächstesJahr', 24]] as const) {
    const response = await page.request.post('/api/v1/members', {
      headers: { 'idempotency-key': randomUUID() },
      data: { lastName: name, joinDate: `${year - years}-04-01` },
    });
    expect(response.ok()).toBe(true);
  }
  const silverNext = await page.request.post('/api/v1/members', {
    headers: { 'idempotency-key': randomUUID() },
    data: { lastName: 'NächstesJubiläum', email: 'jubilaeum@example.org', joinDate: `${year - 49}-04-01` },
  });
  expect(silverNext.ok()).toBe(true);
  const nextId = (await silverNext.json()).id;

  await page.goto(`/mitglieder/ehrungen?jahr=${year}`);
  const list = page.getByRole('list', { name: 'Vereinsjubiläen' });
  await expect(list).toContainText('Zehn');
  await page.getByText('Mitgliedschaftsjubiläen', { exact: true }).click();
  const choices = page.getByRole('group', { name: 'Mitgliedschaftsjubiläen' });
  await choices.getByRole('checkbox', { name: '25 Jahre', exact: true }).press('Space');
  await choices.getByRole('checkbox', { name: '50 Jahre', exact: true }).check();
  await choices.getByRole('checkbox', { name: '50 Jahre', exact: true }).press('Escape');
  await expect(list).toContainText('Silber');
  await expect(list).toContainText('Gold');
  await expect(list).not.toContainText('Zehn');

  await page.getByText('Ansicht', { exact: true }).click();
  await page.getByRole('button', { name: 'Aktuelle Filter als Ansicht speichern' }).click();
  await page.getByLabel('Name der Ansicht').fill('Vereinsehrungen');
  await page.getByRole('button', { name: 'Speichern', exact: true }).click();
  const saved = page.getByRole('list', { name: 'Gespeicherte Ansichten' }).getByRole('button', { name: /^Vereinsehrungen/ });
  await expect(saved).toBeVisible();

  await page.getByRole('combobox', { name: 'Jahr', exact: true }).selectOption(String(year - 1));
  await expect(page.getByText('Keine passenden Jubiläen in diesem Jahr.')).toBeVisible();

  await page.goto(`/mitglieder/ehrungen?jahr=${year + 1}`);
  await page.getByText('Ansicht', { exact: true }).click();
  await saved.click();
  await expect(page.getByRole('combobox', { name: 'Jahr', exact: true })).toHaveValue(String(year + 1));
  await expect(list).toContainText('NächstesJubiläum');
  await expect(list).toContainText('NächstesJahr');
  const recipients = page.waitForRequest((request) => request.url().endsWith('/api/v1/messages/recipients'));
  await page.getByRole('region', { name: 'Vereinsjubiläen' }).getByRole('button', { name: 'E-Mail an alle 2' }).click();
  expect((await recipients).postDataJSON().filter.memberIds).toEqual(expect.arrayContaining([nextId]));
  expect((await recipients).postDataJSON().filter.memberIds).toHaveLength(2);
});
