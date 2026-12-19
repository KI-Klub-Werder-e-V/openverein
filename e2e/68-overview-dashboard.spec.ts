import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

test('overview: shows development + structure under the figures, and a linking todo tile', async ({ page }) => {
  await signIn(page);
  const year = new Date().getFullYear();
  const mk = (data: Record<string, unknown>) => page.request.post('/api/v1/members', { headers: { 'idempotency-key': randomUUID() }, data });

  const div = await (await page.request.post('/api/v1/groups', { headers: { 'idempotency-key': randomUUID() }, data: { name: 'Leichtathletik', shortCode: 'LA', kind: 'division', color: 'gruen' } })).json();
  expect((await mk({ firstName: 'Dana', lastName: 'Dashboard', birthDate: `${year - 30}-05-01`, gender: 'female', email: 'dana@example.org', joinDate: `${year - 2}-01-01`, groupIds: [div.id] })).ok()).toBeTruthy();
  expect((await mk({ firstName: 'Enno', lastName: 'Email', joinDate: `${year - 1}-01-01` })).ok()).toBeTruthy(); // keine E-Mail

  await page.goto('/');
  const insights = page.getByRole('region', { name: 'Entwicklung und Struktur' });
  await expect(insights).toBeVisible();
  await expect(insights.getByText(/Entwicklung · letzte \d+ Monate/)).toBeVisible();
  await expect(insights.getByText('Altersgruppen', { exact: false })).toBeVisible();
  // Enno has no gender on file, so the structure must say so instead of dropping him.
  const genders = insights.getByRole('list', { name: 'Mitglieder nach Geschlecht' });
  await expect(genders.getByRole('listitem').filter({ hasText: 'ohne Angabe' })).toBeVisible();

  // The "ohne E-Mail" tile links into the member list and the list really filters.
  await page.getByRole('link', { name: /Mitglieder ohne E-Mail/ }).click();
  await expect(page).toHaveURL(/email=missing/);
  await expect(page.getByRole('row', { name: /Email, Enno/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /Dashboard, Dana/ })).toHaveCount(0); // Dana hat eine Adresse
});
