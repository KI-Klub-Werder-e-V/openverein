import { expect, it } from 'vitest';
import { BRAND_INK, contrast, organizationPatch } from './organization.ts';

it('checks club colours for readable text on them', () => {
  expect(contrast('#000000', '#ffffff')).toBeCloseTo(21);
  expect(contrast('#bf3a13', BRAND_INK.secondary)).toBeGreaterThan(4.5); // shipped default passes
  expect(organizationPatch.parse({ brandPrimary: '#12355B' }).brandPrimary).toBe('#12355b');
  expect(organizationPatch.parse({ brandSecondary: null }).brandSecondary).toBeNull();
  expect(organizationPatch.safeParse({ brandSecondary: '#ffd700' }).success).toBe(false);
  expect(organizationPatch.safeParse({ brandPrimary: 'red' }).success).toBe(false);
});
