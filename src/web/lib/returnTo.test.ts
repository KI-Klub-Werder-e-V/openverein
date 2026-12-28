import { describe, expect, it } from 'vitest';
import { afterSignInTarget, safeReturnPath, signInAfterExpiry, signInFor, signOutOnPurpose } from './returnTo.ts';

describe('safeReturnPath', () => {
  it('accepts internal paths with query and fragment', () => {
    expect(safeReturnPath('/mitglieder')).toBe('/mitglieder');
    expect(safeReturnPath('/mitglieder/abc?tab=beitraege#x')).toBe('/mitglieder/abc?tab=beitraege#x');
  });
  it.each(['//evil.example', '/\\evil.example', 'https://evil.example', 'javascript:alert(1)', 'mitglieder', '', '/a\nb', '/a\u0000b', '\\\\evil'])(
    'refuses %j',
    (v) => expect(safeReturnPath(v)).toBeNull(),
  );
  it('refuses nothing and very long values', () => {
    expect(safeReturnPath(null)).toBeNull();
    expect(safeReturnPath(undefined)).toBeNull();
    expect(safeReturnPath(`/${'a'.repeat(2000)}`)).toBeNull();
  });
  it('never returns to the sign-in page', () => {
    expect(safeReturnPath('/anmelden')).toBeNull();
    expect(safeReturnPath('/anmelden?zurueck=%2Fx')).toBeNull();
    for (const v of ['/anmelden/', '/Anmelden', '/anmelden/?a=1', '/%61nmelden', '/x/../anmelden']) expect(safeReturnPath(v)).toBeNull();
    expect(safeReturnPath('/anmeldungen')).toBe('/anmeldungen');
  });
});

describe('signInAfterExpiry', () => {
  it('carries the page along, encoded', () => {
    expect(signInAfterExpiry('/mitglieder?q=a&b=1')).toBe('/anmelden?zurueck=%2Fmitglieder%3Fq%3Da%26b%3D1');
  });
  it('needs no return for the overview or the sign-in page', () => {
    expect(signInAfterExpiry('/')).toBe('/anmelden');
    expect(signInAfterExpiry('/anmelden')).toBe('/anmelden');
  });
});

describe('afterSignInTarget', () => {
  it('prefers a pending consent over the page the session ran out on', () => {
    expect(afterSignInTarget('?zurueck=%2Fmitglieder', '/verbinden?x=1')).toBe('/verbinden?x=1');
  });
  it('goes back to the page the session ran out on', () => {
    expect(afterSignInTarget('?zurueck=%2Fmitglieder%3Fq%3Da', null)).toBe('/mitglieder?q=a');
  });
  it('falls back to the overview for a missing or unsafe value', () => {
    expect(afterSignInTarget('', null)).toBe('/');
    expect(afterSignInTarget('?zurueck=%2F%2Fevil.example', null)).toBe('/');
    expect(afterSignInTarget('?zurueck=https%3A%2F%2Fevil.example', null)).toBe('/');
  });
});

describe('signInFor', () => {
  it('carries the page, except right after signing out on purpose', () => {
    signOutOnPurpose(false);
    expect(signInFor('/gruppen')).toBe('/anmelden?zurueck=%2Fgruppen');
    signOutOnPurpose(true);
    expect(signInFor('/gruppen')).toBe('/anmelden');
    signOutOnPurpose(false);
    expect(signInFor('/gruppen')).toBe('/anmelden?zurueck=%2Fgruppen');
  });
});
