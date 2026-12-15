import { expect, it } from 'vitest';
import { BRAND_INK, contrast, organizationPatch, tooLight } from './organization.ts';

it('flags club colours too light for the text on them, but accepts them', () => {
  expect(contrast('#000000', '#ffffff')).toBeCloseTo(21);
  expect(contrast('#bf3a13', BRAND_INK.secondary)).toBeGreaterThan(4.5); // shipped default passes
  expect(organizationPatch.parse({ brandPrimary: '#12355B' }).brandPrimary).toBe('#12355b');
  expect(organizationPatch.parse({ brandSecondary: null }).brandSecondary).toBeNull();
  expect(contrast('#12355b', BRAND_INK.primary)).toBeGreaterThan(4.5);
  expect(organizationPatch.safeParse({ brandSecondary: '#ffd700' }).success).toBe(true);
  expect(tooLight('#ffd700', BRAND_INK.secondary)).toBe(true);
  expect(tooLight('#686868', BRAND_INK.primary)).toBe(true); // fine for --rail-ink, too light for muted rail text
  expect(tooLight('#bf3a13', BRAND_INK.secondary)).toBe(false);
  expect(organizationPatch.safeParse({ brandPrimary: 'red' }).success).toBe(false);
});
