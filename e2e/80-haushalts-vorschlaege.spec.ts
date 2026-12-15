import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

test('Haushalte: Vorschlag aus geteiltem Konto wird zum Haushalt', async ({ page }) => {
  await signIn(page);
  // Eine IBAN, die kein anderer Test benutzt: die e2e-Datenbank ist geteilt, und eine geteilte
  // IBAN zöge fremde Mitglieder in die Gruppe.
  const iban = 'DE41500105170000000815';
  const code = Date.now().toString().slice(-6);
  const ids: string[] = [];
  for (const first of ['Vera', 'Vito']) {
    const m = await (await page.request.post('/api/v1/members', { data: { firstName: first, lastName: `Vorschlag${code}`, joinDate: '2024-01-01' } })).json();
    ids.push(m.id);
    await page.request.patch(`/api/v1/members/${m.id}/payment-method`, { data: { paymentMethod: 'direct_debit' } });
    const r = await page.request.post(`/api/v1/members/${m.id}/mandates`, { data: { signedOn: '2024-02-01', accountHolder: `Vera Vorschlag${code}`, iban } });
    expect(r.status(), await r.text()).toBe(201);
  }

  await page.goto('/mitglieder/haushalte');
  const section = page.getByRole('region', { name: 'Mögliche Haushalte' });
  await expect(section).toContainText(`Vera Vorschlag${code}`);
  // Worauf der Vorschlag beruht, muss dastehen — aber nie die ganze IBAN.
  await expect(section).toContainText('IBAN endet auf 0815');
  await expect(section).not.toContainText(iban);

  await section.getByRole('button', { name: `Vera Vorschlag${code}, Vito Vorschlag${code} als Haushalt zusammenfassen` }).click();
  const detail = page.getByRole('dialog', { name: `Familie Vorschlag${code}` });
  await expect(detail).toContainText(`Es zahlt Vera Vorschlag${code}`);
  await expect(detail).toContainText(`Vito Vorschlag${code}`);
});
