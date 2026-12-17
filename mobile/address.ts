/** The origin of the club's server from what someone types ("verein.example.org"); undefined if it cannot be one. Only https: passwords never travel unencrypted. No user info or backslash: both make an address look like another server's. */
export function clubOrigin(typed: string) {
  const text = typed.trim();
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`);
    return url.protocol === 'https:' && !url.username && !url.password && !text.includes('\\') && url.hostname.includes('.') ? url.origin : undefined;
  } catch {
    return undefined;
  }
}
