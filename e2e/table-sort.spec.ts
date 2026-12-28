import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

test('local sorting uses German labels, native keys and a fixed indicator in both themes', async ({ page }) => {
  await signIn(page);
  // A fixed response also checks that the original order is retained until activation.
  await page.route('**/api/v1/groups*', route => route.fulfill({ json: [
    { id: 'a', name: 'Zelten', memberCount: 2 },
    { id: 'b', name: 'Ältere', memberCount: 10 },
    { id: 'c', name: 'Rad', memberCount: 1 },
  ].map(g => ({ ...g, color: 'gruen', kind: 'division', shortCode: g.id, visibleToMembers: true })) }));
  await page.goto('/gruppen');
  const table = page.getByRole('table', { name: 'Gruppen' });
  const names = table.locator('tbody td:first-child');
  const name = table.getByRole('columnheader', { name: 'Name' });
  const button = name.getByRole('button');
  await expect(names).toHaveText(['Zelten', 'Ältere', 'Rad']);
  await expect(table.locator('[aria-sort]')).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const width = (await name.boundingBox())!.width;
  await button.press('Enter');
  await expect(name).toHaveAttribute('aria-sort', 'ascending');
  await expect(names).toHaveText(['Ältere', 'Rad', 'Zelten']);
  await button.press('Space');
  await expect(name).toHaveAttribute('aria-sort', 'descending');
  await expect(button).toBeFocused();
  await expect(names).toHaveText(['Zelten', 'Rad', 'Ältere']);
  expect((await name.boundingBox())!.width).toBe(width);
  await page.emulateMedia({ colorScheme: 'dark' });
  const count = table.getByRole('columnheader', { name: 'Mitglieder' });
  await count.getByRole('button').click();
  await expect(count).toHaveAttribute('aria-sort', 'ascending');
  await expect(table.locator('[aria-sort]')).toHaveCount(1);
  await expect(names).toHaveText(['Rad', 'Zelten', 'Ältere']);
});

test('server sort keeps the search, resets the cursor and keeps the selected member', async ({ page }) => {
  await signIn(page);
  const suffix = Date.now().toString();
  for (const name of ['Anna', 'Berta']) {
    const res = await page.request.post('/api/v1/members', { data: { lastName: 'Sortprobe' + suffix, firstName: name, joinDate: '2021-01-01' } });
    expect(res.ok()).toBe(true);
  }
  // Use real cursor pages without creating 51 members for this test.
  await page.route('**/api/v1/members?*', async route => {
    const url = new URL(route.request().url());
    url.searchParams.set('limit', '1');
    await route.continue({ url: url.href });
  });
  await page.goto('/mitglieder?q=Sortprobe' + suffix);
  const table = page.getByRole('table', { name: 'Mitglieder' });
  const header = table.getByRole('columnheader', { name: 'Name' });
  const first = table.locator('tbody tr').first();
  await expect(first).toContainText('Anna');
  const more = page.getByRole('button', { name: 'Weitere laden' });
  await more.click();
  await expect(table.locator('tbody tr')).toHaveCount(2);
  await first.getByRole('checkbox').check();
  await expect(table.locator('thead .cb button')).toHaveCount(0);
  for (const direction of ['asc', 'desc']) {
    const response = page.waitForResponse(r => r.url().includes('/api/v1/members?') && r.url().includes('direction=' + direction));
    await header.getByRole('button').click();
    const url = new URL((await response).url());
    expect(url.searchParams.get('q')).toBe('Sortprobe' + suffix);
    expect(url.searchParams.get('sort')).toBe('name');
    expect(url.searchParams.has('cursor')).toBe(false);
  }
  await expect(first).toContainText('Berta');
  await expect(table.locator('tbody tr')).toHaveCount(1);
  await more.click();
  await expect(table.getByRole('row').filter({ hasText: 'Anna' }).getByRole('checkbox')).toBeChecked();
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(header.getByRole('button')).toBeVisible();
});
