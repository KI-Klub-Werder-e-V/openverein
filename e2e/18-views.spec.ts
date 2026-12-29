import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { createDb } from '../src/server/db.ts';
import { signIn } from './helpers.ts';

test('member list: filter chip by age, save the view, open it again from the picker', async ({ page }) => {
  await signIn(page);
  const year = new Date().getFullYear();
  await page.request.post('/api/v1/members', { data: { firstName: 'Fiona', lastName: 'Filterkind', birthDate: `${year - 9}-02-02`, joinDate: '2024-01-01' } });
  await page.goto('/mitglieder');
  // "+ Filter" adds a chip whose editor opens in place.
  await page.getByText('Filter', { exact: true }).click();
  await page.getByRole('button', { name: 'Alter' }).click();
  await page.getByLabel('bis (Alter)').fill('12');
  await page.getByRole('button', { name: 'Anwenden' }).click();
  await expect(page.getByRole('group', { name: 'Aktive Filter' })).toContainText('Alter bis 12');
  await expect(page.getByRole('table', { name: 'Mitglieder' })).toContainText('Filterkind, Fiona');

  await page.getByText('Ansicht', { exact: true }).click();
  await page.getByRole('button', { name: 'Aktuelle Filter als Ansicht speichern' }).click();
  await page.getByLabel('Name der Ansicht').fill('Kinder bis 12');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByRole('group', { name: 'Aktive Filter' })).toContainText('Gespeichert, nur für Dich');
  const update = page.getByRole('button', { name: 'Ansicht aktualisieren', exact: true });
  await expect(update).toHaveCount(0);
  await page.getByRole('button', { name: 'Filter Alter entfernen' }).click();
  await page.getByText('Ansicht', { exact: true }).click();
  await expect(update).toBeEnabled();
  await update.click();
  await expect(page.getByRole('form', { name: 'Aktualisierung bestätigen' })).toContainText('„Kinder bis 12“');
  await page.getByRole('button', { name: 'Abbrechen', exact: true }).click();

  await page.goto('/mitglieder');
  await page.getByText('Ansicht', { exact: true }).click();
  await page.getByRole('list', { name: 'Gespeicherte Ansichten' }).getByRole('button', { name: /^Kinder bis 12\b(?!.*löschen)/ }).click();
  await expect(page).toHaveURL(/alter_bis=12/);
  // Removing the chip clears the filter.
  await page.getByRole('button', { name: 'Filter Alter entfernen' }).click();
  await expect(page).not.toHaveURL(/alter_bis/);
});

test('member list: update the selected view only when its filters changed and after confirmation', async ({ page }) => {
  await signIn(page);
  await page.setViewportSize({ width: 1280, height: 620 });
  const suffix = randomUUID().slice(0, 8);
  const name = `Jugend aktualisieren ${suffix}`;
  const otherName = `Vergleichsansicht ${suffix}`;
  const saved = await page.request.post('/api/v1/member-views', { data: { name, params: 'alter_bis=16' } });
  const other = await page.request.post('/api/v1/member-views', { data: { name: otherName, params: '' } });
  expect(saved.status()).toBe(201);
  expect(other.status()).toBe(201);
  const { id } = await saved.json();
  const { id: otherId } = await other.json();

  await page.goto('/mitglieder');
  const picker = page.getByText('Ansicht', { exact: true });
  await picker.click();
  await page.getByRole('list', { name: 'Gespeicherte Ansichten' }).getByRole('button', { name: new RegExp('^' + name + '(?!.*löschen)') }).click();
  await expect(page).toHaveURL(/alter_bis=16/);
  await picker.click();
  await expect(page.getByRole('button', { name: 'Ansicht aktualisieren', exact: true })).toHaveCount(0);
  await picker.click();
  await page.getByRole('button', { name: 'Filter Alter entfernen' }).click();
  await expect(page).not.toHaveURL(/alter_bis/);

  await picker.click();
  const update = page.getByRole('button', { name: 'Ansicht aktualisieren', exact: true });
  await expect(update).toBeInViewport({ ratio: 1 });
  const savedViews = page.getByRole('list', { name: 'Gespeicherte Ansichten' });
  expect(await savedViews.evaluate(list => list.getBoundingClientRect().bottom))
    .toBeLessThanOrEqual(await update.evaluate(button => button.getBoundingClientRect().top));
  await update.click();
  const confirmation = page.getByRole('form', { name: 'Aktualisierung bestätigen' });
  await expect(confirmation).toContainText(`„${name}“`);
  await expect(confirmation).toBeInViewport({ ratio: 1 });
  await confirmation.getByRole('button', { name: 'Abbrechen' }).click();
  expect(await (await page.request.get('/api/v1/member-views')).json()).toEqual(expect.arrayContaining([
    expect.objectContaining({ id, params: 'alter_bis=16' }),
  ]));

  await page.getByRole('button', { name: 'Ansicht aktualisieren', exact: true }).click();
  await confirmation.getByRole('button', { name: 'Ansicht aktualisieren', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: `Ansicht „${name}“ wurde aktualisiert.` })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ansicht aktualisieren', exact: true })).toHaveCount(0);
  expect(await (await page.request.get('/api/v1/member-views')).json()).toEqual(expect.arrayContaining([
    expect.objectContaining({ id, params: '' }),
    expect.objectContaining({ id: otherId, name: otherName, params: '' }),
  ]));
});

test('member list: changing search with the shortcut requires a fresh update confirmation', async ({ page }) => {
  await signIn(page);
  const apiPath = '/api/v1/member-views';
  const name = 'Suchansicht ' + randomUUID();
  const saved = await page.request.post(apiPath, { data: { name, params: 'q=Gespeichert' } });
  expect(saved.status()).toBe(201);
  const original = await saved.json();

  await page.goto('/mitglieder');
  const picker = page.getByText('Ansicht', { exact: true });
  await picker.click();
  const views = page.getByRole('list', { name: 'Gespeicherte Ansichten' });
  await views.getByRole('button', { name: new RegExp('^' + name + '.*nur für Dich') }).click();
  await expect(page).toHaveURL(/[?&]q=Gespeichert(?:&|$)/);

  const search = page.getByRole('searchbox', { name: 'Mitglieder suchen' });
  await search.fill('ErsterSuchbegriff');
  await expect(page).toHaveURL(/[?&]q=ErsterSuchbegriff(?:&|$)/);
  await picker.click();
  const update = page.getByRole('button', { name: 'Ansicht aktualisieren', exact: true });
  const confirmation = page.getByRole('form', { name: 'Aktualisierung bestätigen' });
  await update.click();
  await expect(confirmation).toBeVisible();

  await page.keyboard.press('/');
  await expect(search).toBeFocused();
  await search.fill('NeuerSuchbegriff');
  await expect(confirmation).toBeHidden();
  await expect(page).toHaveURL(/[?&]q=NeuerSuchbegriff(?:&|$)/);
  expect(await (await page.request.get(apiPath)).json()).toEqual(expect.arrayContaining([original]));

  await update.click();
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole('button', { name: 'Ansicht aktualisieren', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Ansicht „' + name + '“ wurde aktualisiert.' })).toBeVisible();
  expect(await (await page.request.get(apiPath)).json()).toEqual(expect.arrayContaining([
    { ...original, params: 'q=NeuerSuchbegriff' },
  ]));
});

test('member list: choose which legacy view to update when multiple views share a name', async ({ page }) => {
  await signIn(page);
  const apiPath = '/api/v1/member-views';
  const name = 'Jugend ' + randomUUID();
  const saved = await page.request.post(apiPath, { data: { name, params: 'alter_bis=16' } });
  expect(saved.status()).toBe(201);
  const original = await saved.json();
  const legacyName = '  ' + name.toUpperCase() + '  ';

  // An existing duplicate must be seeded in the E2E database because POST now rejects duplicates.
  const db = createDb(process.env.E2E_DATABASE_URL ?? 'postgres://openverein:openverein@localhost:54329/openverein_e2e');
  let legacyId: string;
  try {
    const view = await db.selectFrom('saved_view').select(['organization_id', 'owner_id', 'created_at'])
      .where('id', '=', original.id).executeTakeFirstOrThrow();
    const legacy = await db.insertInto('saved_view')
      .values({ ...view, name: legacyName, params: 'alter_bis=18', shared_role_id: null, scope: 'members' })
      .returning('id').executeTakeFirstOrThrow();
    legacyId = legacy.id;
  } finally {
    await db.destroy();
  }

  await page.goto('/mitglieder?alter_bis=21');
  await page.getByText('Ansicht', { exact: true }).click();
  const views = page.getByRole('list', { name: 'Gespeicherte Ansichten' });
  await expect(views.getByRole('button', { name: 'ID ' + original.id })).toBeVisible();
  await expect(views.getByRole('button', { name: 'ID ' + legacyId })).toBeVisible();
  await page.getByRole('button', { name: 'Aktuelle Filter als Ansicht speichern' }).click();
  await page.getByRole('textbox', { name: 'Name der Ansicht' }).fill(name);
  await page.getByRole('button', { name: 'Speichern', exact: true }).click();

  const confirmation = page.getByRole('form', { name: 'Aktualisierung bestätigen' });
  const choice = confirmation.getByRole('combobox', { name: 'Bestehende Ansicht' });
  const update = confirmation.getByRole('button', { name: 'Ansicht aktualisieren', exact: true });
  await expect(choice).toHaveValue('');
  await expect(choice.getByRole('option')).toHaveCount(3);
  await expect(choice.getByRole('option', { name: 'ID ' + original.id })).toHaveAttribute('value', original.id);
  await expect(choice.getByRole('option', { name: 'ID ' + legacyId })).toHaveAttribute('value', legacyId);
  await expect(update).toBeDisabled();

  await choice.selectOption(legacyId);
  await expect(update).toBeEnabled();
  await update.click();
  await expect(page.getByRole('status')).toHaveJSProperty('textContent', `Ansicht „${legacyName}“ wurde aktualisiert.`);

  const response = await page.request.get(apiPath);
  expect(response.status()).toBe(200);
  const matches = (await response.json() as { name: string }[]).filter((view) => view.name.trim().toLowerCase() === name.toLowerCase());
  expect(matches).toHaveLength(2);
  expect(matches).toEqual(expect.arrayContaining([
    original,
    { ...original, id: legacyId, name: legacyName, params: 'alter_bis=21' },
  ]));
});

/**
 * The chip editor is a form inside the chip, so two broad rules used to reach its buttons: `.fchip button`
 * (the chip's "×", 24 × 24 px) and `.menu-list button` (a flat menu row). "Anwenden" came out as a small grey
 * box instead of a button. Measured, not eyeballed, because both rules only win on specificity.
 */
test('member list: the chip editor keeps real buttons, and a menu with no room below opens upwards', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 620 });
  await signIn(page);
  await page.goto('/mitglieder');

  await page.getByText('Filter', { exact: true }).click();
  await page.getByRole('button', { name: 'Alter' }).click();
  const apply = page.getByRole('button', { name: 'Anwenden' });
  await expect(apply).toBeVisible();
  const style = await apply.evaluate((el) => {
    const s = getComputedStyle(el);
    return { background: s.backgroundColor, width: parseFloat(s.width), height: parseFloat(s.height), align: s.textAlign };
  });
  expect(style.background).not.toBe('rgba(0, 0, 0, 0)');
  expect(style.width).toBeGreaterThan(60);
  expect(style.height).toBeGreaterThanOrEqual(32);
  expect(style.align).toBe('center');

  // The facet list is taller than the space under the chip: it has to open upwards, inside the window.
  await page.goto('/mitglieder');
  await page.getByText('Filter', { exact: true }).click();
  const list = page.locator('.filters .menu-list');
  await expect(list).toBeVisible();
  const box = await list.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom, up: el.classList.contains('menu-up'), inner: window.innerHeight };
  });
  expect(box.up).toBe(true);
  expect(box.top).toBeGreaterThanOrEqual(0);
  expect(box.bottom).toBeLessThanOrEqual(box.inner);
});

test('member list: keep the chosen view on reload while editing an age filter', async ({ page }) => {
  await signIn(page);
  const name = 'Jugend ' + randomUUID().slice(0, 8);
  const apiPath = '/api/v1/member-views';
  const saved = await page.request.post(apiPath, { data: { name, params: 'alter_bis=16' } });
  await expect(saved).toBeOK();
  const original = await saved.json();
  await page.goto('/mitglieder?alter_bis=16');
  const picker = page.locator('.viewpick summary');
  const update = page.getByRole('button', { name: 'Ansicht aktualisieren', exact: true });
  await picker.click();
  const choice = page.getByRole('button', { name: new RegExp('^' + name) });
  await expect(choice).toBeVisible();
  await expect(update).toHaveCount(0);
  await choice.click();
  await expect(page.locator('.viewpick')).not.toHaveAttribute('open', '');
  await page.reload();
  await page.getByLabel('Filter Alter ändern').click();
  await page.getByLabel('bis (Alter)').fill('18');
  await page.getByRole('button', { name: 'Anwenden' }).click();
  await expect(page).toHaveURL(/alter_bis=18/);
  await expect(picker).toContainText(name);
  await picker.click();
  await expect(update).toBeInViewport({ ratio: 1 });
  await update.click();
  await expect(page.getByRole('form', { name: 'Aktualisierung bestätigen' })).toContainText(name);
  await update.click();
  await expect(page.getByRole('status').filter({ hasText: name })).toBeVisible();
  expect(await (await page.request.get(apiPath)).json()).toContainEqual({ ...original, params: 'alter_bis=18' });
});
