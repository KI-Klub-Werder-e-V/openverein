import { clubOrigin } from './address.ts';

// The native shell injects this bridge; its HTTP client is not bound by CORS, so any OpenVerein server answers.
type Bridge = { nativePromise(plugin: string, method: string, options: object): Promise<{ status: number; url: string; data: unknown }> };

const form = document.querySelector('form')!;
const error = document.querySelector<HTMLElement>('#error')!;
const buttons = form.querySelectorAll('button');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const start = (e.submitter as HTMLButtonElement).value;
  error.hidden = true;
  for (const b of buttons) b.disabled = true;
  try {
    const origin = await findClub(String(new FormData(form).get('address')));
    // Caught by the shell (MainActivity.java, SceneDelegate.swift): it keeps the address and restarts on the club's server.
    location.href = `openverein://verein?${new URLSearchParams({ url: origin, start })}`;
  } catch (err) {
    error.textContent = (err as Error).message;
    error.hidden = false;
  } finally {
    for (const b of buttons) b.disabled = false;
  }
});

async function findClub(typed: string) {
  const origin = clubOrigin(typed);
  if (!origin) throw new Error('Gib die Adresse so ein: verein.example.org');
  const http = (window as unknown as { Capacitor: Bridge }).Capacitor;
  const r = await http.nativePromise('CapacitorHttp', 'request', { method: 'GET', url: `${origin}/api/v1/public/branding`, connectTimeout: 10_000, readTimeout: 10_000 })
    .catch(() => { throw new Error('Keine Antwort von dieser Adresse. Prüfe die Schreibweise und Deine Internetverbindung.'); });
  // The answer may come from another host (a redirect to www): the app has to open that one.
  const final = clubOrigin(r.url || origin);
  if (r.status !== 200 || !final || typeof r.data !== 'object' || r.data === null || !('portalName' in r.data)) throw new Error('Unter dieser Adresse läuft kein OpenVerein.');
  return final;
}
