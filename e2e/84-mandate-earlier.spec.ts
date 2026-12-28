import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { createDb } from '../src/server/db.ts';
import { signIn } from './helpers.ts';
import { e2eDatabaseUrl } from './reset-db.ts';

// Issue #229: "Frühere Mandate" offers the last debit date for an expired mandate, and entering a recent date brings it back.
const db = createDb(e2eDatabaseUrl);

/** A member with one mandate in the sheet, then that mandate expired the way the nightly job expires it. */
async function expiredMandate(page: Page, code: string, name: string) {
  const h = () => ({ 'idempotency-key': randomUUID() });
  const member = await (await page.request.post('/api/v1/members', { headers: h(), data: { firstName: name, lastName: `Frueher${code}`, joinDate: '2020-01-01' } })).json();
  await page.goto(`/mitglieder/${member.id}`);
  const sheet = page.getByRole('dialog', { name: `Frueher${code}, ${name}` });
  await sheet.getByRole('tab', { name: 'Beiträge' }).click();
  await sheet.getByRole('button', { name: 'Mandat erfassen' }).click();
  await sheet.getByLabel('IBAN').fill('DE02 1203 0000 0000 2020 51');
  await sheet.getByLabel('Datum auf dem Mandat').fill('2021-01-15');
  await sheet.getByRole('button', { name: 'Mandat speichern' }).click();
  await expect(sheet.getByRole('region', { name: 'SEPA-Lastschriftmandat' })).toContainText('Aktiv');
  const row = await db.selectFrom('sepa_mandate').select(['id', 'organization_id']).where('person_id', '=', member.personId).where('status', '=', 'active').executeTakeFirstOrThrow();
  await db.updateTable('sepa_mandate').set({ status: 'expired' }).where('id', '=', row.id).execute();
  await db.insertInto('audit_event').values({ organization_id: row.organization_id, actor_label: 'System', action: 'mandate.expired', entity_type: 'sepa_mandate', entity_id: row.id, diff: null }).execute();
  await page.goto(`/mitglieder/${member.id}`);
  const again = page.getByRole('dialog', { name: `Frueher${code}, ${name}` });
  await again.getByRole('tab', { name: 'Beiträge' }).click();
  return again.getByRole('region', { name: 'SEPA-Lastschriftmandat' });
}

test('Frühere Mandate: a recent last debit date brings the expired mandate back', async ({ page }) => {
  await signIn(page);
  const code = Date.now().toString(36).slice(-5);
  await page.request.patch('/api/v1/organization', { headers: { 'if-match': '*' }, data: { creditorId: 'DE98ZZZ09999999999', iban: 'DE89370400440532013000' } });
  const mandate = await expiredMandate(page, code, 'Recent');

  await expect(mandate.getByRole('heading', { name: 'Frühere Mandate' })).toBeVisible();
  const earlier = mandate.locator('li').filter({ hasText: 'Abgelaufen' });
  await expect(earlier).toHaveCount(1);
  await earlier.getByRole('button', { name: 'Letzte Lastschrift eintragen' }).click();
  await mandate.getByLabel('Datum der letzten Lastschrift').fill('2025-06-01');
  await mandate.getByRole('button', { name: 'Speichern' }).click();

  // Within 36 months: the mandate is active again and no longer listed as earlier.
  await expect(mandate.getByRole('heading', { name: 'Frühere Mandate' })).toHaveCount(0);
  await expect(mandate).toContainText('Aktiv');
  await expect(mandate).toContainText('zuletzt 01.06.2025');
});

test('Frühere Mandate: an older last debit date keeps the mandate expired and shows that date', async ({ page }) => {
  await signIn(page);
  const code = Date.now().toString(36).slice(-5);
  await page.request.patch('/api/v1/organization', { headers: { 'if-match': '*' }, data: { creditorId: 'DE98ZZZ09999999999', iban: 'DE89370400440532013000' } });
  const mandate = await expiredMandate(page, code, 'Alt');

  const earlier = mandate.locator('li').filter({ hasText: 'Abgelaufen' });
  await earlier.getByRole('button', { name: 'Letzte Lastschrift eintragen' }).click();
  await mandate.getByLabel('Datum der letzten Lastschrift').fill('2021-06-01');
  await mandate.getByRole('button', { name: 'Speichern' }).click();

  // Older than 36 months: still expired, and the entered date is shown on the earlier mandate.
  await expect(mandate.getByRole('heading', { name: 'Frühere Mandate' })).toBeVisible();
  await expect(mandate.locator('li').filter({ hasText: 'Abgelaufen' })).toContainText('zuletzt eingezogen am 01.06.2021');
  await expect(mandate.locator('li').filter({ hasText: 'Abgelaufen' }).getByRole('button', { name: 'Letzte Lastschrift eintragen' })).toHaveCount(1);
});
