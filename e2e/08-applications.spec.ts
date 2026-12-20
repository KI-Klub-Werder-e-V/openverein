import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

test('applications: public form, board accepts, member exists', async ({ page }) => {
  await signIn(page);
  const slug = `mitmachen-${Date.now()}`;
  const group = await (await page.request.post('/api/v1/groups', { data: { name: `Yoga ${Date.now() % 1000}`, shortCode: `Y${Date.now() % 1000}` } })).json();
  const form = await page.request.post('/api/v1/application-forms', { data: { slug, title: 'Mitglied werden', groupIds: [group.id], consentText: 'Ich erkenne die Satzung an.', askMandate: false } });
  expect(form.ok()).toBe(true);

  await page.goto(`/aufnahme/${slug}`);
  await expect(page.getByRole('heading', { name: 'Mitglied werden' })).toBeVisible();
  await page.getByLabel('Vorname').fill('Ada');
  await page.getByLabel('Nachname').fill('Antrag');
  await page.getByLabel('Geburtsdatum').fill('1990-02-03');
  await page.getByLabel('E-Mail').fill(`ada-${Date.now()}@example.org`);
  await page.getByLabel('Straße und Hausnummer').fill('Weg 1');
  await page.getByLabel('Postleitzahl').fill('12345');
  await page.getByLabel('Ort').fill('Musterstadt');
  await page.getByLabel(group.name).check();
  await page.getByLabel(/Satzung/).check();
  await page.waitForTimeout(3100); // forms filled in under three seconds count as bots
  await page.getByRole('button', { name: 'Antrag abschicken' }).click();
  await expect(page.getByRole('heading', { name: 'Danke!' })).toBeVisible();

  await page.goto('/antraege');
  await page.getByRole('row', { name: /Antrag, Ada/ }).click();
  await page.getByRole('dialog', { name: 'Ada Antrag' }).getByRole('button', { name: 'Aufnehmen' }).click();
  await expect(page).toHaveURL(/\/mitglieder\/[0-9a-f-]+$/);
  await expect(page.getByRole('dialog').getByText('Antrag, Ada').or(page.getByRole('dialog').getByRole('heading', { name: /Ada/ }))).toBeVisible();
});

test('applications: shows all current fee amounts before entering a birth date', async ({ page }) => {
  await signIn(page);
  const slug = `beitrag-${Date.now()}`;
  const createPlan = async (name: string, version: Record<string, unknown>) => {
    const plan = await page.request.post('/api/v1/fee-plans', { data: { name, version: { validFrom: '2020-01-01', ...version } } });
    expect(plan.status()).toBe(201);
    return (await plan.json()).id;
  };
  const regular = await createPlan('Vereinsbeitrag', {
    intervalMonths: 12, amountCents: 7500, admissionFeeCents: 1000,
    ageBrackets: [{ upToAge: 13, amountCents: 3000 }, { upToAge: 17, amountCents: 4500 }],
  });
  const supporter = await createPlan('Förderbeitrag', { intervalMonths: 1, amountCents: 500 });
  const form = await page.request.post('/api/v1/application-forms', {
    data: { slug, title: 'Beitragsauswahl', feePlanIds: [regular, supporter], consentText: 'Ich erkenne die Satzung an.', askMandate: false },
  });
  expect(form.status()).toBe(201);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/aufnahme/${slug}`);
  const fees = page.getByRole('group', { name: 'Beitrag', exact: true });
  const agePlan = fees.getByRole('radio', { name: 'Vereinsbeitrag', exact: true });
  await expect(page.getByLabel('Geburtsdatum')).toHaveValue('');
  await expect(agePlan).toHaveAccessibleDescription(/Bis 13 Jahre 30,00\s+€ jährlich.*14–17 Jahre 45,00\s+€ jährlich.*Ab 18 Jahren 75,00\s+€ jährlich.*Aufnahmegebühr 10,00\s+€ einmalig/);
  const otherPlan = fees.getByRole('radio', { name: /Förderbeitrag 5,00\s+€ monatlich/ });
  await otherPlan.check();
  await agePlan.check();
  await expect(agePlan).toBeChecked();
  await expect(otherPlan).not.toBeChecked();
});
