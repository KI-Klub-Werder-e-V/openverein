import type { CapacitorConfig } from '@capacitor/cli';

// The mobile apps load the web app from the club's own OpenVerein server, so API, sign-in and permissions are
// exactly those of the web app (no separate native code path). Without OPENVEREIN_URL the app asks for the club's
// address on its first start; with it, e.g. https://verein.example.org, it belongs to that one club (docs/mobile.md).
const url = process.env.OPENVEREIN_URL;
// Passwords and member data must never travel unencrypted: http only for an explicit local development build.
const devHttp = process.env.OPENVEREIN_DEV_HTTP === 'true' && !!url && /^http:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2)(:\d+)?(\/|$)/.test(url);
if (url && !url.startsWith('https://') && !devHttp) {
  throw new Error(`OPENVEREIN_URL muss mit https:// beginnen (${url}). Nur für die lokale Entwicklung: OPENVEREIN_DEV_HTTP=true mit localhost oder 10.0.2.2.`);
}

const config: CapacitorConfig = {
  appId: process.env.OPENVEREIN_APP_ID ?? 'org.openverein.app',
  appName: process.env.OPENVEREIN_APP_NAME ?? 'OpenVerein',
  webDir: 'dist/mobile',
  server: url ? { url, cleartext: devHttp } : { errorPath: 'fehler.html' },
  // The sign-in pages offer "Anderen Verein wählen" only to the app that can (AuthLayout.tsx).
  appendUserAgent: url ? undefined : 'OpenVereinApp',
  android: { allowMixedContent: false },
};

export default config;
