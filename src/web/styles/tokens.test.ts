import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { brandOnDark, contrast } from '../../shared/organization.ts';

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');
const [base, night] = css.split('@supports');
const light = Object.fromEntries([...base!.matchAll(/--([a-z0-9-]+): (#[0-9a-f]{6}|rgb\([^)]+\));/g)].map((m) => [m[1]!, m[2]!]));
const pairs = [...night!.matchAll(/--([a-z0-9-]+): light-dark\((#[0-9a-f]{6}|rgb\([^)]+\)), (#[0-9a-f]{6}|rgb\([^)]+\))\);/g)].map((m) => ({ name: m[1]!, light: m[2]!, dark: m[3]! }));
const dark: Record<string, string> = { ...light, ...Object.fromEntries(pairs.map((p) => [p.name, p.dark])) };

it('repeats every light value unchanged in the dark block', () => {
  expect(pairs.length).toBeGreaterThan(25);
  for (const p of pairs) expect(p.light, p.name).toBe(light[p.name]);
});

it('keeps the dark palette readable (WCAG AA)', () => {
  const low: string[] = [];
  const check = (fg: string, bg: string, min: number) => { const c = contrast(dark[fg]!, dark[bg]!); if (c < min) low.push(`${fg} on ${bg}: ${c.toFixed(2)}`); };
  for (const bg of ['ground', 'surface', 'surface-sunk', 'accent-soft']) {
    for (const fg of ['ink', 'ink-2', 'ink-3', 'accent-text']) check(fg, bg, 4.5);
    for (const fg of ['line-strong', 'focus', ...Object.keys(light).filter((k) => k.startsWith('court-'))]) check(fg, bg, 3);
  }
  for (const s of ['ok', 'warn', 'danger']) for (const bg of [`${s}-soft`, 'ground', 'surface', 'surface-sunk', 'accent-soft']) check(s, bg, 4.5);
  check('accent-ink', 'accent', 4.5);
  check('accent-ink', 'accent-hover', 4.5);
  check('accent', 'surface', 3);
  expect(low).toEqual([]);
});

it('lifts any club colour for the dark design until it stands out, with white text still readable on it', () => {
  for (const c of ['#000000', '#12355b', '#0b3d2e', '#7a0019', '#bf3a13', '#8a1c7c']) {
    expect(contrast(brandOnDark(c), '#ffffff'), c).toBeGreaterThanOrEqual(4.5);
    expect(contrast(brandOnDark(c), dark.surface!), c).toBeGreaterThanOrEqual(3);
  }
  // Already light (the club's own choice): left alone.
  expect(brandOnDark('#ffd700')).toBe('#ffd700');
});
