/**
 * Where to go after signing in again when the session ran out on a page (`/anmelden?zurueck=…`). Only an internal path
 * counts: one slash, no second slash or backslash (protocol-relative or odd URLs), no scheme. Anything else is ignored,
 * so a crafted link cannot send a freshly signed-in person to another site. The sign-in page itself is no target.
 */
export function safeReturnPath(value: string | null | undefined): string | null {
  if (!value || value.length > 2000) return null;
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\') || [...value].some((c) => c.charCodeAt(0) < 32)) return null;
  // Compared the way the router matches: decoded, any case, trailing slashes ignored.
  try {
    if (/^\/anmelden\/*$/i.test(decodeURI(new URL(value, 'http://x').pathname))) return null;
  } catch {
    return null;
  }
  return value;
}

/** The address of the sign-in page for a session that ran out on `path` (path with query). The overview needs no return. */
export function signInAfterExpiry(path: string): string {
  const back = safeReturnPath(path);
  return back && back !== '/' ? `/anmelden?zurueck=${encodeURIComponent(back)}` : '/anmelden';
}

/** Target right after signing in: a pending consent first, then the page the session ran out on, else the overview. */
export function afterSignInTarget(search: string, consentPath: string | null): string {
  return consentPath || safeReturnPath(new URLSearchParams(search).get('zurueck')) || '/';
}

// Signing out on purpose ("Abmelden") must not bring the person back to this page after the next sign-in.
let leftOnPurpose = false;
export const signOutOnPurpose = (on: boolean) => {
  leftOnPurpose = on;
};

/** Where the signed-out routes send a person who stands on `path`: with the page as the way back, unless they just signed out. */
export const signInFor = (path: string): string => (leftOnPurpose ? '/anmelden' : signInAfterExpiry(path));
