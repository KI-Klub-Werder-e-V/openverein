import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

test('Haushalte: Vorschlag aus geteiltem Konto wird zum Haushalt', async ({ page }) => {
  await signIn(page);
  // Eine IBAN, die kein anderer Test benutzt: die e2e-Datenbank ist geteilt, und eine geteilte
  // IBAN zöge fremde Mitglieder in die Gruppe.
  const iban = 'DE41500105170000000815';
  const code = Date.now().toString().slice(-6);
  for (const first of ['Vera', 'Vito']) {
    const m = await (await page.request.post('/api/v1/members', { data: { firstName: first, lastName: `Vorschlag${code}`, joinDate: '2024-01-01' } })).json();
    await page.request.patch(`/api/v1/members/${m.id}/payment-method`, { data: { paymentMethod: 'direct_debit' } });
    const r = await page.request.post(`/api/v1/members/${m.id}/mandates`, { data: { signedOn: '2024-02-01', accountHolder: `Vorschlag${code} Vera`, iban } });
    expect(r.status(), await r.text()).toBe(201);
  }

  await page.goto('/mitglieder/haushalte');
  const section = page.getByRole('region', { name: 'Mögliche Haushalte' });
  await expect(section).toContainText(`Vera Vorschlag${code}`);
  // Worauf der Vorschlag beruht, muss dastehen — aber nie die ganze IBAN.
  await expect(section).toContainText('IBAN endet auf 0815');
  await expect(section).not.toContainText(iban);

  const suggestion = section.getByRole('listitem').filter({ hasText: `Vito Vorschlag${code}` });
  await expect(suggestion.getByRole('textbox')).toHaveCount(0);
  const open = suggestion.getByRole('button', { name: /als Haushalt zusammenfassen/ });
  await open.click();
  const panel = page.getByRole('dialog', { name: 'Haushalt zusammenfassen' });
  const name = panel.getByLabel('Haushaltsname');
  await name.fill('Verworfener Entwurf');
  await panel.getByRole('button', { name: 'Abbrechen' }).click();
  await open.click();
  await expect(name).toHaveValue(`Familie Vorschlag${code}`);
  await name.fill(`Testhaushalt ${code}`);
  await panel.getByRole('button', { name: 'Haushalt anlegen' }).click();
  const created = page.getByRole('dialog', { name: `Testhaushalt ${code}` });
  await expect(created).toContainText(`Es zahlt Vera Vorschlag${code}`);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await created.getByRole('button', { name: 'Haushalt umbenennen' }).click();
  await created.getByLabel('Haushaltsname').fill('   ');
  await expect(created.getByRole('button', { name: 'Namen speichern' })).toBeDisabled();
  await created.getByLabel('Haushaltsname').fill(`Familie Vorschlag${code}`);
  await created.getByRole('button', { name: 'Namen speichern' }).click();
  const detail = page.getByRole('dialog', { name: `Familie Vorschlag${code}` });
  await expect(detail).toContainText(`Vito Vorschlag${code}`);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: `Familie Vorschlag${code}`, exact: true })).toBeVisible();

  // Zieht später ein Geschwisterkind auf dasselbe Konto nach, gehört es in den bestehenden Haushalt
  // und nicht in einen zweiten daneben.
  const spaet = await (await page.request.post('/api/v1/members', { data: { firstName: 'Vicky', lastName: `Vorschlag${code}`, joinDate: '2024-01-01' } })).json();
  await page.request.patch(`/api/v1/members/${spaet.id}/payment-method`, { data: { paymentMethod: 'direct_debit' } });
  expect((await page.request.post(`/api/v1/members/${spaet.id}/mandates`, { data: { signedOn: '2024-02-01', accountHolder: `Vorschlag${code} Vera`, iban } })).status()).toBe(201);

  await page.reload();
  await expect(section).toContainText(`Familie Vorschlag${code} besteht schon`);
  await section.getByRole('button', { name: `Vicky Vorschlag${code} zu Familie Vorschlag${code} hinzufügen` }).click();
  await expect(detail).toContainText(`Vicky Vorschlag${code}`);
  // Die beiden vorhandenen bleiben drin, das Nachtragen schickt die ganze Liste.
  await expect(detail).toContainText(`Vito Vorschlag${code}`);
  await expect(detail).toContainText(`Es zahlt Vera Vorschlag${code}`);
});
