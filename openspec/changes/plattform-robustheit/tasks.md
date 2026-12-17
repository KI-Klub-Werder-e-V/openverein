## 1. Aufnahmeformular

- [x] 1.1 Test: der sechste Antrag eines Absenders in einer Stunde bekommt 429, ein anderer Absender nicht
- [x] 1.2 Rate-Limit der Route `POST /public/forms/:slug/submit` auf 5 je Stunde und Absender

## 2. Webhooks

- [x] 2.1 Test: nach einer gescheiterten Zustellung bleibt der Rest der Warteschlange unversucht und wartet den Backoff ab
- [x] 2.2 `processWebhooks` schiebt die übrigen eingereihten Zustellungen des Webhooks in einem Update auf den Backoff-Zeitpunkt

## 3. Gesamtexport

- [x] 3.1 Test: Dateien über `FULL_EXPORT_MAX_MB` lassen den Export-Job mit „zu groß“ scheitern
- [x] 3.2 Einstellung `FULL_EXPORT_MAX_MB` (Voreinstellung 500); Größenprüfung vor dem Laden in `buildFullExport`

## 4. E-Mail-Warteschlange

- [x] 4.1 Test: eine Zustellung, die vor dem SMTP-Aufruf scheitert, ist nach dem letzten Versuch `failed`, die Nachricht abgeschlossen
- [x] 4.2 Fehlerzweig in `processClub` setzt `failed` ab `MAX_ATTEMPTS` und schließt die Nachricht ab
