## Why

Eine Prüfung des Betriebs hat vier Stellen gefunden, an denen ein einzelner Absender, ein ausgefallener Empfänger oder ein großer Verein den Server belastet oder Arbeit endlos wiederholt wird: Ein Client kann die stündliche Obergrenze von 60 Aufnahmeanträgen für den ganzen Verein allein aufbrauchen. Ein fehlschlagender Webhook-Empfänger bekommt nach jedem Fehler sofort die nächste Zustellung aus seiner Warteschlange. Der Gesamtexport lädt alle Dateien in den Speicher, ohne Obergrenze. Eine E-Mail-Zustellung, die schon vor dem SMTP-Aufruf scheitert (etwa beim Erzeugen des PDF), wird ohne Ende wiederholt.

## What Changes

- Öffentliches Aufnahmeformular: höchstens 5 Anträge je Absender (IPv4-Adresse oder IPv6-/64-Netz) und Stunde; die Obergrenze von 60 je Formular und Stunde bleibt.
- Webhooks: Scheitert eine Zustellung, warten alle übrigen eingereihten Zustellungen desselben Webhooks mindestens bis zum selben Backoff-Zeitpunkt.
- Gesamtexport: Vor dem Laden summiert der Server die Größe der gespeicherten Dateien des Vereins; über `FULL_EXPORT_MAX_MB` (Voreinstellung 500) schlägt der Export mit 413 „Der Export ist für diese Version zu groß“ fehl. Kein Streaming.
- E-Mail-Warteschlange: Auch ein Fehler vor dem SMTP-Aufruf zählt als Versuch; nach dem dritten Versuch ist die Zustellung `failed`, und die Nachricht wird abgeschlossen.

## Capabilities

### New Capabilities

### Modified Capabilities
- `members`: Begrenzung öffentlicher Aufnahmeanträge je Absender.
- `api`: Webhook-Backoff gilt für die ganze Warteschlange eines Empfängers.
- `import`: Größengrenze des vollständigen Exports.
- `communication`: Zustellungen geben nach dem letzten Versuch auf, auch bei Fehlern vor dem Versand.

## Impact

Geändert: `src/server/routes/applications.ts`, `src/server/webhooks/worker.ts`, `src/server/mail/worker.ts`, `src/server/exports/full.ts`, `src/server/config.ts` (neue Einstellung `FULL_EXPORT_MAX_MB`). Tests in `tests/applications.test.ts`, `tests/webhooks.test.ts`, `tests/fullExport.test.ts`, `tests/messages.test.ts`. Keine Migration, keine neue Abhängigkeit. Der Betreiber-Export (`/operator/tenants/:id/export.zip`) unterliegt derselben Grenze.
