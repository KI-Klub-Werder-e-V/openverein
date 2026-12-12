## 1. Datenmodell

- [x] 1.1 Migration `0135_paypal_payment_app.sql`: `env` und `client_id` an `paypal_payment`; die Portal-Route schreibt beide beim Anlegen

## 2. Server

- [x] 2.1 `payableBlocker` prüft den laufenden Einzug vor der Zahlungsart, damit Geld für eine Rechnung im Einzug nie zugeordnet wird
- [x] 2.2 Webhook: `PAYMENT.CAPTURE.REFUNDED` und `PAYMENT.CAPTURE.REVERSED` nehmen die Zahlung zurück (wie die Kasse, mit Protokoll, idempotent); Teilerstattung nur protokolliert
- [x] 2.3 `PUT /settings/paypal`: 409 `paypal-pending`, wenn die Client-ID bei offenem Capture gelöscht werden soll
- [x] 2.4 Anspruch einer Zahlung einer anderen PayPal-App wird freigegeben (Portal und stündlicher Nachcheck)

## 3. Doku

- [x] 3.1 `docs/handbuch-kasse.md`: Webhook-Ereignisse, Erstattung, Rückbuchung, Einzug, App-Wechsel

## 4. Tests

- [x] 4.1 `tests/paypal.test.ts`: Webhook eines anderen Vereins, Rechnung im laufenden Einzug, Erstattung und Rückbuchung (doppelt gemeldet, Buchhaltung storniert), Teilerstattung, Zugang löschen abgelehnt, App-Wechsel
