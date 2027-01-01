import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

test('household tariff: joint application becomes one tariff for two members', async ({ page }) => {
  await signIn(page);
  const title = 'Partnerantrag';
  const slug = 'partnerantrag-test';
  const plan = await page.request.post('/api/v1/fee-plans', { data: {
    name: 'Partnertarif Test', householdMinMembers: 2, householdMaxMembers: 2,
    version: { amountCents: 3200, intervalMonths: 1, validFrom: '2020-01-01' },
  } });
  expect(plan.status()).toBe(201);
  const form = await page.request.post('/api/v1/application-forms', { data: {
    slug, title, feePlanIds: [(await plan.json()).id], askMandate: false, consentText: 'Ich erkenne die Satzung an.',
  } });
  expect(form.status()).toBe(201);

  await page.goto(`/aufnahme/${slug}`);
  const other = page.getByRole('group', { name: 'Weitere Person 1' });
  await expect(page.getByRole('radio', { name: /Partnertarif Test/ })).toBeChecked();
  await expect(other).toBeVisible();
  await expect(page.getByText('Dieser Tarif gilt für genau 2 Mitglieder.', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Weitere Person hinzufügen', exact: true })).toHaveCount(0);
  await page.getByLabel('Vorname', { exact: true }).first().fill('Ada');
  await page.getByLabel('Nachname', { exact: true }).first().fill('Partnertest');
  await page.getByLabel('Geburtsdatum', { exact: true }).first().fill('1990-02-03');
  await page.getByLabel('E-Mail', { exact: true }).first().fill('ada-partnertest@example.org');
  await page.getByLabel('Straße und Hausnummer').fill('Weg 1');
  await page.getByLabel('Postleitzahl').fill('12345');
  await page.getByLabel('Ort', { exact: true }).fill('Musterstadt');
  await other.getByLabel('Vorname').fill('Ben');
  await other.getByLabel('Nachname').fill('Partnertest');
  await other.getByLabel('Geburtsdatum').fill('1991-04-04');
  await other.getByLabel('E-Mail').fill('ben-partnertest@example.org');
  const authorization = page.getByLabel(/berechtigt, die genannten Personen/);
  const submit = page.getByRole('button', { name: 'Antrag abschicken' });
  await page.getByLabel(/Satzung/).check();
  await submit.click();
  await expect(authorization).toHaveAttribute('aria-invalid', 'true');
  await expect(authorization).toHaveAccessibleDescription('Bitte bestätige, dass Du die weiteren Personen anmelden darfst.');
  await authorization.check();
  await page.waitForTimeout(3100); // public form protects against immediate submission
  await submit.click();
  await expect(page.getByRole('heading', { name: 'Danke!' })).toBeVisible();

  await page.goto('/antraege');
  await page.getByRole('row', { name: /Partnertest, Ada/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Ada Partnertest' });
  await expect(sheet.getByText(/Ben Partnertest/)).toBeVisible();
  await sheet.getByRole('button', { name: 'Aufnehmen', exact: true }).click();
  await expect(page).toHaveURL(/\/mitglieder\/[0-9a-f-]+$/);
  const houses = await (await page.request.get('/api/v1/households')).json();
  const created = houses.find((h: { name: string }) => h.name === 'Haushalt Partnertest');
  expect(created.members).toHaveLength(2);
  expect(created.tariffs).toEqual([expect.objectContaining({ name: 'Partnertarif Test' })]);

  await page.goto('/mitglieder/haushalte');
  await page.getByRole('button', { name: 'Haushalt Partnertest', exact: true }).click();
  const tariff = page.getByRole('region', { name: 'Haushaltstarif', exact: true });
  const now = new Date();
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString().slice(0, 10);
  await tariff.getByLabel('Tarif', { exact: true }).selectOption({ label: 'Partnertarif Test (genau 2 Mitglieder)' });
  await tariff.getByLabel('Tarifwechsel ab').fill(next);
  await tariff.getByRole('button', { name: 'Tarifwechsel prüfen' }).click();
  await expect(tariff.getByText('Diese Hauptbeiträge enden vor dem Stichtag:')).toBeVisible();
  await expect(tariff.getByText('2 Mitglieder · es zahlt Ada Partnertest.')).toBeVisible();
  await tariff.getByRole('button', { name: 'Abbrechen' }).click();
});

test('backdates an individual switch and then confirms the household preview', async ({ page }) => {
  await signIn(page);
  async function create(path: string, data: object) {
    const response = await page.request.post(`/api/v1/${path}`, { data });
    expect(response.status(), await response.text()).toBe(201);
    return response.json();
  }
  const version = { validFrom: '2023-01-01', intervalMonths: 1, amountCents: 1500 };
  const old = await create('fee-plans', { name: 'Einzeln alt', version });
  const next = await create('fee-plans', { name: 'Einzeln neu', version });
  const family = await create('fee-plans', { name: 'Familie rückwirkend', householdMinMembers: 2, version });
  const member = (firstName: string) => create('members', { firstName, lastName: 'Wechseltest', joinDate: '2023-01-01' });
  const payer = await member('Mona');
  const partner = await member('Jan');
  await create('households', { name: 'Haushalt Wechseltest', payerPersonId: payer.personId, memberIds: [payer.id, partner.id] });
  await create(`members/${payer.id}/fee-assignments`, { feePlanId: old.id, validFrom: '2023-01-01' });
  await page.goto(`/mitglieder/${payer.id}`);
  const sheet = page.getByRole('dialog', { name: 'Wechseltest, Mona' });
  await sheet.getByRole('tab', { name: 'Beiträge' }).click();
  await sheet.getByRole('button', { name: 'Wechseln', exact: true }).click();
  await sheet.getByLabel('Beitragsart', { exact: true }).selectOption(next.id);
  await sheet.getByLabel('ab', { exact: true }).fill('2024-01-01');
  await sheet.getByRole('button', { name: 'Wechsel speichern' }).click();
  await expect(sheet.getByText('Hauptbeitrag · ab 01.01.2023 bis 31.12.2023')).toBeVisible();

  await page.goto('/mitglieder/haushalte');
  await page.getByRole('button', { name: 'Haushalt Wechseltest', exact: true }).click();
  const tariff = page.getByRole('region', { name: 'Haushaltstarif', exact: true });
  await tariff.getByLabel('Tarif', { exact: true }).selectOption(family.id);
  await tariff.getByLabel('Tarifwechsel ab').fill('2024-07-01');
  await tariff.getByRole('button', { name: 'Tarifwechsel prüfen' }).click();
  await expect(tariff.getByText(/Einzeln neu.*01.01.2024/)).toBeVisible();
  await tariff.getByRole('button', { name: 'Tarifwechsel bestätigen' }).click();
  await expect(tariff.locator('time[datetime="2024-07-01"]')).toBeVisible();
});
