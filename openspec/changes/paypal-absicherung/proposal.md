## Why

Eine Prüfung der PayPal-Zahlungen im Portal hat vier Lücken gezeigt: Geld von PayPal konnte eine Rechnung begleichen, die gerade im Lastschrifteinzug steckt (das Mitglied zahlt doppelt); Erstattungen und Rückbuchungen bei PayPal ließen die Rechnung bezahlt; das Löschen des PayPal-Zugangs während einer ungeklärten Zahlung ließ das Geld unverbucht; und der Wechsel der PayPal-App (etwa Sandbox → Live) sperrte eine Rechnung mit laufender Zahlung 30 Tage lang für PayPal.

## What Changes

- Eine Rechnung in einem laufenden Lastschrifteinzug gilt für PayPal immer als „im Einzug“, auch wenn das Mitglied per Lastschrift zahlt. Kommt trotzdem Geld, wird es nicht zugeordnet und als zu erstatten protokolliert.
- Der Webhook verarbeitet `PAYMENT.CAPTURE.REFUNDED` und `PAYMENT.CAPTURE.REVERSED`: Eine voll erstattete oder zurückgebuchte Zahlung wird wie bei der Kasse zurückgenommen (Rechnung wieder offen und mahnbar, Buchung wird storniert), mit Protokolleintrag in derselben Transaktion. Doppelte Ereignisse wirken einmal. Eine Teilerstattung bleibt stehen und wird je PayPal-Refund-ID einmal protokolliert.
- `PUT /settings/paypal` lehnt mit 409 ab, Client-ID oder Umgebung zu löschen oder zu ändern, solange ein Capture begonnen und nicht abgeschlossen ist. Ausschalten bleibt möglich.
- Jede PayPal-Zahlung merkt sich die App (Umgebung und Client-ID), mit der die Order angelegt wurde. Passt sie nicht mehr zu den Einstellungen und hat ihr Capture nicht begonnen, wird die Order nicht mehr eingezogen und sperrt die Rechnung nicht; ein begonnener Capture wird nie wegen eines App-Wechsels freigegeben.
- Handbuch Kasse: zu abonnierende Webhook-Ereignisse und was bei Erstattung und Rückbuchung passiert.

## Capabilities

### Modified Capabilities
- `member-portal`: PayPal-Zahlungen gegen Doppelzahlung, Erstattung, Rückbuchung und App-Wechsel abgesichert.

## Impact

Migration `0135_paypal_payment_app.sql` (Spalten `env` und `client_id` an `paypal_payment`, leer bei alten Zeilen). Geändert: `src/server/payments/`, `src/server/routes/paypal.ts`, die Anlage der Zahlung in `src/server/routes/portal.ts`, `src/server/db.ts`, `docs/handbuch-kasse.md`, `tests/paypal.test.ts`. Keine neue Abhängigkeit.
