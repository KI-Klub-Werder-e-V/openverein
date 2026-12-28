import { expect, it } from 'vitest';
import { brandInk, contrast, organizationPatch } from './organization.ts';

it('accepts light and dark club colours and supports resetting them', () => {
  expect(contrast('#000000', '#ffffff')).toBeCloseTo(21);
  expect(organizationPatch.parse({ brandPrimary: '#12355B' }).brandPrimary).toBe('#12355b');
  expect(organizationPatch.parse({ brandSecondary: null }).brandSecondary).toBeNull();
  expect(organizationPatch.safeParse({ brandSecondary: '#ffd700' }).success).toBe(true);
  expect(organizationPatch.safeParse({ brandPrimary: 'red' }).success).toBe(false);
});

it.each([
  ['#ffff00', '#000000'], ['#12355b', '#ffffff'], ['#bf3a13', '#ffffff'],
  ['#757575', '#ffffff'], ['#767676', '#000000'], ['#ff0000', '#000000'],
])('selects the stronger WCAG contrast on %s', (bg, expected) => {
  expect(brandInk(bg)).toBe(expected);
  expect(contrast(bg, brandInk(bg))).toBeGreaterThanOrEqual(4.5);
});
