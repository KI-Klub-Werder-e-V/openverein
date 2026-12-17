import { expect, it } from 'vitest';
import { clubOrigin } from '../mobile/address.ts';

it('turns what someone types into the origin of the club’s server', () => {
  expect(clubOrigin(' Verein.example.org ')).toBe('https://verein.example.org');
  expect(clubOrigin('https://verein.example.org/portal/anmelden?x=1')).toBe('https://verein.example.org');
  expect(clubOrigin('verein.example.org:8443')).toBe('https://verein.example.org:8443');
});

it('refuses what is no address, hides its real server or would travel unencrypted', () => {
  for (const typed of ['', 'verein', 'TSV Musterstadt', 'http://verein.example.org', 'javascript://example.org', 'https://verein.example.org@evil.example', 'https://:verein.example.org@evil.example', 'https://evil.example\\@verein.example.org']) expect(clubOrigin(typed), typed).toBeUndefined();
});
