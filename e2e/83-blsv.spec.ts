import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { insertSession } from '../src/server/auth/session.ts';
import { hashPassword } from '../src/server/auth/password.ts';
import { createDb } from '../src/server/db.ts';
import { createClub } from '../src/server/routes/auth.ts';
import { ADMIN, signIn } from './helpers.ts';
import { e2eDatabaseUrl } from './reset-db.ts';

test('BLSV: fehlende Spartennummer ergänzen und Excel-Datei herunterladen', async ({ page, baseURL }) => {
  // Keep the default club available for other specs, even when this test runs first.
  await signIn(page);
  await page.context().clearCookies();

  // Every member in the club must be reportable. Give each attempt its own club.
  const email = `blsv-${randomUUID()}@example.org`;
  const passwordHash = await hashPassword(ADMIN.password);
  const db = createDb(e2eDatabaseUrl);
  let session: string;
  try {
    // Opened directly: without MULTI_TENANT the sign-in knows one club only.
    session = await db.transaction().execute(async (tx) => insertSession(tx, (await createClub(tx, {
      name: 'BLSV-Testverein', isDemo: false, hostname: null,
      admin: { name: 'BLSV Test', email, passwordHash },
    })).user.id));
  } finally {
    await db.destroy();
  }
  await page.context().addCookies([{ name: 'ov_session', value: session, url: baseURL! }]);

  const group = await page.request.post('/api/v1/groups', { data: { name: 'Laienspiel', shortCode: 'BLSV-LS' } });
  await expect(group).toBeOK();
  const { id } = await group.json();
  const member = await page.request.post('/api/v1/members', { data: {
    firstName: 'Ina', lastName: 'Bühne', gender: 'female', birthDate: '1970-02-01', joinDate: '2000-01-01', groupIds: [id],
  } });
  await expect(member).toBeOK();
  await page.goto('/mitglieder/bestandserhebung?jahr=2000');
  await expect(page.getByLabel('Jahr')).toHaveValue('2000');
  await expect(page.getByRole('link', { name: 'CSV' })).toHaveAttribute('href', '/api/v1/reports/census.csv?year=2000');
  await page.getByLabel('Meldestelle').selectOption('blsv');
  const excel = page.getByRole('button', { name: 'Excel (.xlsx)' });
  await excel.click();
  await page.getByText('Fehlende Angaben anzeigen', { exact: false }).click();
  await expect(page.getByRole('alert')).toContainText(`Mitglied ${(await member.json()).membershipNumber} – Gruppe mit Spartennummer am 1.1.2000`);

  await page.goto(`/gruppen/${id}`);
  await page.getByRole('button', { name: /BLSV-Spartennummer bearbeiten/ }).click();
  await page.getByLabel('BLSV-Spartennummer').fill('9');
  await page.getByLabel('BLSV-Spartennummer').press('Enter');
  await expect(page.getByRole('button', { name: /BLSV-Spartennummer bearbeiten/ })).toContainText('9');
  await page.goto('/mitglieder/bestandserhebung?jahr=2000&meldestelle=blsv');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.waitForResponse('**/api/v1/reports/census/blsv.xlsx?year=2000').then((response) => {
      expect(response.status()).toBe(200);
    }),
    excel.click(),
  ]);
  expect(download.suggestedFilename()).toBe('BLSV-2000.xlsx');
});
