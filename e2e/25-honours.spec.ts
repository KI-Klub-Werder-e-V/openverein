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
  for (const [name, years] of [['Silber', 25], ['Gold', 50], ['Zehn', 10]] as const) {
    const response = await page.request.post('/api/v1/members', {
      headers: { 'idempotency-key': randomUUID() },
      data: { lastName: name, joinDate: `${year - years}-04-01` },
    });
    expect(response.ok()).toBe(true);
  }
  const silverNext = await page.request.post('/api/v1/members', {
    headers: { 'idempotency-key': randomUUID() },
    data: { lastName: 'NächstesJahr', joinDate: `${year - 24}-04-01` },
  });
  expect(silverNext.ok()).toBe(true);
  const goldNext = await page.request.post('/api/v1/members', {
    headers: { 'idempotency-key': randomUUID() },
    data: { lastName: 'NächstesJubiläum', email: 'jubilaeum@example.org', joinDate: `${year - 49}-04-01` },
  });
  expect(goldNext.ok()).toBe(true);
  const expectedIds = [(await silverNext.json()).id, (await goldNext.json()).id];

  await page.goto(`/mitglieder/ehrungen?jahr=${year}`);
  const list = page.getByRole('list', { name: 'Vereinsjubiläen' });
  await expect(list).toContainText('Zehn');
  await page.getByText('Mitgliedschaftsjubiläen', { exact: true }).click();
  const choices = page.getByRole('group', { name: 'Mitgliedschaftsjubiläen' });
  const silver = choices.getByRole('checkbox', { name: '25 Jahre', exact: true });
  const gold = choices.getByRole('checkbox', { name: '50 Jahre', exact: true });
  await silver.press('Space');
  await expect(silver).toBeChecked();
  await gold.click();
  await expect(gold).toBeChecked();
  await expect(silver).toBeChecked();
  await gold.press('Escape');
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
  expect((await recipients).postDataJSON().filter.memberIds.toSorted()).toEqual(expectedIds.toSorted());
});

test('honours: invalid filter links block results and bulk email until corrected or reset', async ({ page }) => {
  await signIn(page);
  const year = new Date().getFullYear();
  for (const [name, years] of [['LinkfilterSilber', 25], ['LinkfilterZehn', 10]] as const) {
    const response = await page.request.post('/api/v1/members', {
      headers: { 'idempotency-key': randomUUID() },
      data: { lastName: name, joinDate: `${year - years}-04-01` },
    });
    expect(response.ok()).toBe(true);
  }

  const list = page.getByRole('list', { name: 'Vereinsjubiläen' });
  const notice = page.getByRole('alert').filter({ hasText: 'Der Jubiläumsfilter im Link ist ungültig.' });
  const bulkEmail = page.getByRole('button', { name: /E-Mail an alle/ });
  const filterMenu = page.getByText('Mitgliedschaftsjubiläen', { exact: true });

  await page.goto(`/mitglieder/ehrungen?jahr=${year}&jubilaeen=25,26`);
  await expect(notice).toBeVisible();
  await expect(list).toHaveCount(0);
  await expect(bulkEmail).toHaveCount(0);
  await filterMenu.click();
  const silver = page.getByRole('checkbox', { name: '25 Jahre', exact: true });
  await silver.click();
  await expect(silver).toBeChecked();
  await expect(notice).toHaveCount(0);
  await expect(list).toContainText('LinkfilterSilber');
  await expect(list).not.toContainText('LinkfilterZehn');

  await page.goto(`/mitglieder/ehrungen?jahr=${year}&jubilaeen=25&jubilaeen=50`);
  await expect(notice).toBeVisible();
  await expect(list).toHaveCount(0);
  await expect(bulkEmail).toHaveCount(0);
  await filterMenu.click();
  await page.getByRole('button', { name: 'Filter zurücksetzen', exact: true }).click();
  await expect(page).not.toHaveURL(/[?&]jubilaeen=/);
  await expect(page.getByRole('combobox', { name: 'Jahr', exact: true })).toHaveValue(String(year));
  await expect(notice).toHaveCount(0);
  await expect(list).toContainText('LinkfilterSilber');
  await expect(list).toContainText('LinkfilterZehn');
  await expect(page.getByRole('region', { name: 'Vereinsjubiläen' }).getByRole('button', { name: /E-Mail an alle/ })).toBeVisible();
});

test('honours: resolve a case-insensitive name conflict by updating the existing view', async ({ page }) => {
  await signIn(page);
  const year = new Date().getFullYear() + 1;
  const apiPath = '/api/v1/member-views?scope=honours';
  const saved = await page.request.post(apiPath, { data: { name: 'Goldene Ehrung', params: 'jubilaeen=25' } });
  expect(saved.status()).toBe(201);
  const original = await saved.json();

  await page.goto(`/mitglieder/ehrungen?jahr=${year}&jubilaeen=50`);
  await page.getByText('Ansicht', { exact: true }).click();
  await page.getByRole('button', { name: 'Aktuelle Filter als Ansicht speichern' }).click();
  const name = page.getByRole('textbox', { name: 'Name der Ansicht' });
  await name.fill('GOLDENE EHRUNG');
  const save = page.getByRole('button', { name: 'Speichern', exact: true });
  await save.click();
  const confirmation = page.getByRole('form', { name: 'Aktualisierung bestätigen' });
  await expect(confirmation).toContainText('Eine Ansicht mit diesem Namen existiert bereits. Möchtest du die bestehende Ansicht aktualisieren?');
  await confirmation.getByRole('button', { name: 'Anderen Namen vergeben' }).click();
  await expect(name).toBeFocused();
  await expect(name).toHaveValue('GOLDENE EHRUNG');
  await save.click();
  await confirmation.getByRole('button', { name: 'Ansicht aktualisieren', exact: true }).click();

  await expect(page.getByRole('status').filter({ hasText: 'Ansicht „Goldene Ehrung“ wurde aktualisiert.' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Jahr', exact: true })).toHaveValue(String(year));
  const matches = (await (await page.request.get(apiPath)).json() as { name: string }[]).filter((v) => v.name.toLowerCase() === 'goldene ehrung');
  expect(matches).toEqual([{ ...original, params: 'jubilaeen=50' }]);
});

test('honours: show update only for a selected own view with changed filters', async ({ page }) => {
  await signIn(page);
  const apiPath = '/api/v1/member-views?scope=honours';
  const name = 'Direkte Aktualisierung';
  const saved = await page.request.post(apiPath, { data: { name, params: 'jubilaeen=25' } });
  await expect(saved).toBeOK();
  const original = await saved.json();
  await page.goto('/mitglieder/ehrungen?jubilaeen=85');
  const picker = page.getByText('Ansicht', { exact: true });
  const update = page.getByRole('button', { name: 'Ansicht aktualisieren', exact: true });
  await picker.click();
  const choose = page.getByRole('button', { name: /^Direkte Aktualisierung/ });
  await expect(choose).toBeVisible();
  await expect(update).toHaveCount(0);
  await choose.click();
  await expect(page).toHaveURL(/jubilaeen=25/);
  await picker.click();
  await expect(update).toHaveCount(0);

  const toggle = async () => {
    await page.getByText(/^Mitgliedschaftsjubiläen/).first().click();
    const milestone = page.getByRole('checkbox', { name: '85 Jahre', exact: true });
    await milestone.click();
    await milestone.press('Escape');
    await picker.click();
  };
  await toggle();
  await expect(update).toBeEnabled();
  await toggle();
  await expect(page).toHaveURL(/jubilaeen=25$/);
  await expect(update).toHaveCount(0);
  await toggle();
  await update.click();
  await expect(page.getByRole('form', { name: 'Aktualisierung bestätigen' })).toContainText(`„${name}“`);
  await update.click();
  await expect(page.getByRole('status').filter({ hasText: name })).toBeVisible();
  await expect(update).toHaveCount(0);
  expect(await (await page.request.get(apiPath)).json()).toContainEqual({ ...original, params: 'jubilaeen=25%2C85' });
});

test('honours: birthday selection survives a saved view and addresses matching birthdays on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await signIn(page);
  const year = new Date().getFullYear();
  const existing = await page.request.get(`/api/v1/reports/honours?year=${year}`);
  await expect(existing).toBeOK();
  const { birthdays } = await existing.json() as { birthdays: { years: number; memberId: string }[] };
  const recipients = birthdays.filter(b => b.years === 18 || b.years >= 100).map(b => b.memberId);
  for (const age of [18, 30, 103]) {
    const member = await page.request.post('/api/v1/members', {
      headers: { 'idempotency-key': randomUUID() },
      data: { lastName: `Geburtstag ${age}`, birthDate: `${year - age}-07-01`, joinDate: `${year - 10}-01-01` },
    });
    expect(member.ok()).toBe(true);
    if (age !== 30) recipients.push((await member.json()).id);
  }
  await page.goto(`/mitglieder/ehrungen?jahr=${year}&jubilaeen=25&geburtstage=31`);
  await expect(page.getByRole('alert')).toContainText('Der Geburtstagsfilter im Link ist ungültig.');
  await expect(page.getByRole('button', { name: /E-Mail an alle/ })).toHaveCount(0);
  await page.getByText('Geburtstagsalter', { exact: true }).click();
  await page.getByRole('button', { name: 'Filter zurücksetzen' }).click();
  await expect(page.getByRole('region', { name: 'Runde Geburtstage' })).toContainText('Geburtstag 30');
  await expect(page).toHaveURL(/jubilaeen=25/);
  await page.getByText('Geburtstagsalter', { exact: true }).click();
  const choices = page.getByRole('group', { name: 'Geburtstagsalter' });
  const eighteen = choices.getByRole('checkbox', { name: '18 Jahre', exact: true });
  const hundredPlus = choices.getByRole('checkbox', { name: 'Ab 100 Jahren' });
  await eighteen.click();
  await expect(eighteen).toBeChecked();
  await hundredPlus.click();
  await expect(hundredPlus).toBeChecked();
  await expect(eighteen).toBeChecked();
  await hundredPlus.press('Escape');
  const viewPicker = page.locator('summary').filter({ hasText: 'Ansicht' });
  await viewPicker.click();
  await page.getByRole('button', { name: 'Aktuelle Filter als Ansicht speichern' }).click();
  await page.getByLabel('Name der Ansicht').fill('Geburtstagsgrüße');
  await page.getByRole('button', { name: 'Speichern', exact: true }).click();
  const saved = page.getByRole('list', { name: 'Gespeicherte Ansichten' }).getByRole('button', { name: /^Geburtstagsgrüße/ });
  await expect(saved).toBeVisible();
  await page.goto(`/mitglieder/ehrungen?jahr=${year - 1}`);
  await viewPicker.click();
  await saved.click();
  await expect(page.getByRole('combobox', { name: 'Jahr' })).toHaveValue(String(year - 1));
  await page.getByRole('combobox', { name: 'Jahr' }).selectOption(String(year));
  await expect(page).toHaveURL(/jubilaeen=25/);
  const group = page.getByRole('region', { name: 'Runde Geburtstage' });
  await expect(group).toContainText('Geburtstag 103');
  await expect(group).not.toContainText('Geburtstag 30');
  const request = page.waitForRequest((req) => req.url().endsWith('/api/v1/messages/recipients'));
  await group.getByRole('button', { name: `E-Mail an alle ${recipients.length}`, exact: true }).click();
  expect((await request).postDataJSON().filter.memberIds.toSorted()).toEqual(recipients.toSorted());
});
