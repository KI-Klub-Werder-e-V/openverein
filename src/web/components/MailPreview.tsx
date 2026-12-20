/** Server-rendered, sanitized mail. The sandbox also isolates links and styles from the admin UI. */
export function MailPreview({ html }: { html: string }) {
  return <>
    <p className="hint">Links öffnen die Zielseite innerhalb der Vorschau.</p>
    <iframe className="mail-preview" title="E-Mail-Inhalt" sandbox="" srcDoc={'<!doctype html><meta name="color-scheme" content="light dark"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'">' + html} />
  </>;
}
