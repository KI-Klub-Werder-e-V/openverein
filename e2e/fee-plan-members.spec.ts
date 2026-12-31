import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

test('groups and fee plans show the same dated member list on desktop and mobile', async ({ page }, testInfo) => {
  await signIn(page);
  async function create(path: string, data: object) {
    const response = await page.request.post('/api/v1/' + path, { data });
    expect(response.status(), await response.text()).toBe(201);
    return (await response.json()).id as string;
  }

  const memberId = await create('members', { firstName: 'Anna', lastName: 'Stichtag', joinDate: '2021-01-01' });
  const groupId = await create('groups', { name: 'Stichtagsgruppe', shortCode: 'STG' });
  const feePlanId = await create('fee-plans', { name: 'Stichtagsbeitrag', version: { validFrom: '2021-01-01', amountCents: 500, intervalMonths: 12 } });
  const period = { validFrom: '2022-01-01', validTo: '2080-12-31' };
  await create('group-memberships', { memberId, groupId, ...period });
  await create(`members/${memberId}/fee-assignments`, { feePlanId, ...period });

  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of [`gruppen/${groupId}`, `beitraege/${feePlanId}`]) {
      await page.goto('/' + path);
      const section = page.getByRole('region', { name: 'Mitglieder am' });
      const date = section.getByLabel('Stichtag');
      const today = await page.evaluate(() => new Intl.DateTimeFormat('en-CA').format(new Date()));
      await expect(date).toHaveValue(today);
      const link = section.getByRole('link', { name: 'Stichtag, Anna' });
      await expect(link).toBeVisible();
      await expect(section.getByRole('status')).toHaveText('1 Mitglied');
      expect(await section.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      await section.screenshot({ path: testInfo.outputPath(`${path.split('/')[0]}-${width}.png`) });
      await date.fill('2021-12-31');
      await expect(section.getByRole('status')).toHaveText('0 Mitglieder');
      await expect(section.getByText(/An diesem Tag/)).toBeVisible();
      await expect(link).toHaveCount(0);
      await date.fill('2080-12-31');
      await link.click();
      await expect(page.getByRole('dialog', { name: 'Stichtag, Anna' })).toBeVisible();
      await expect(page).toHaveURL(new RegExp('/mitglieder/' + memberId + '$'));
    }
  }
});
