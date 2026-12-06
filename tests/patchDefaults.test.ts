import { afterAll, describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { patchBodies } from '../src/server/app.ts';
import { client, reset, setupClub, testApp } from './helpers.ts';

const ctx = await testApp();
afterAll(() => ctx.close());

// Defaults a PATCH may set on purpose: they choose how the change applies, they are not stored fields.
const INTENDED: Record<string, string[]> = { '/api/v1/events/:id': ['scope'] };

describe('PATCH changes only what the client sends', () => {
  it('no PATCH body schema fills in a default for a missing field', () => {
    expect(patchBodies.size).toBeGreaterThan(10);
    const filled: Record<string, string[]> = {};
    for (const [url, schema] of patchBodies) {
      const r = (schema as z.ZodType).safeParse({});
      if (!r.success || typeof r.data !== 'object' || r.data === null) continue;
      const keys = Object.keys(r.data).filter((k) => !(INTENDED[url] ?? []).includes(k));
      if (keys.length) filled[url] = keys;
    }
    expect(filled).toEqual({});
  });

  it('renaming keeps hidden fields, sensitivity, visibility and the opening balance', async () => {
    await reset(ctx.db);
    const admin = client(ctx.app, { cookie: (await setupClub(ctx.app)).cookie });

    const kw = (await admin.get('/roles')).body.find((r: { name: string }) => r.name.startsWith('Kassenwart'));
    const role = (await admin.post('/roles', { name: 'Kasse Nord', permissions: kw.permissions, restrictedFields: ['iban', 'birth_date'] })).body;
    expect((await admin.patch(`/roles/${role.id}`, { name: 'Kasse Süd' })).body.restrictedFields).toEqual(['iban', 'birth_date']);
    expect((await admin.patch(`/roles/${role.id}`, { permissions: { ...role.permissions, events: 'read' } })).body.restrictedFields).toEqual(['iban', 'birth_date']);

    const field = (await admin.post('/custom-fields', { key: 'allergien', label: 'Allergien', type: 'text', sensitive: true, visibleToMember: true, editableByMember: true, required: true })).body;
    const renamed = (await admin.patch(`/custom-fields/${field.id}`, { label: 'Allergien und Unverträglichkeiten' })).body;
    expect({ sensitive: renamed.sensitive, visibleToMember: renamed.visibleToMember, editableByMember: renamed.editableByMember, required: renamed.required }).toEqual({ sensitive: true, visibleToMember: true, editableByMember: true, required: true });

    const group = (await admin.post('/groups', { name: 'Vorstand intern', shortCode: 'VI', kind: 'segment', visibleToMembers: false })).body;
    expect((await admin.patch(`/groups/${group.id}`, { name: 'Vorstand (intern)' })).body.visibleToMembers).toBe(false);

    // A rename must not switch off the police certificate requirement (§ 72a SGB VIII), nor turn a division into a group.
    const youth = (await admin.post('/groups', { name: 'Jugend U14', shortCode: 'U14', kind: 'division', requiresPoliceCheck: true })).body;
    const after = (await admin.patch(`/groups/${youth.id}`, { name: 'Jugend U14/U16' })).body;
    expect({ police: after.requiresPoliceCheck, kind: after.kind }).toEqual({ police: true, kind: 'division' });

    const account = (await admin.post('/bank-accounts', { name: 'Vereinskonto', iban: 'DE89370400440532013000', bic: 'COBADEFFXXX', openingDate: '2026-01-01', openingBalanceCents: 100000, minLeadDays: 5 })).body;
    const acc = (await admin.patch(`/bank-accounts/${account.id}`, { name: 'Girokonto' })).body;
    expect({ opening: acc.openingBalanceCents, lead: acc.minLeadDays }).toEqual({ opening: 100000, lead: 5 });
  });
});
