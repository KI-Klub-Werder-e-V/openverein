## 1. Zahlungen und Journal

- [x] 1.1 `POST /invoices/:id/payments`: Zahlungsdatum nach dem heutigen Tag des Vereins ablehnen (`future-payment`)
- [x] 1.2 `syncAllocations`: Storno einer Zahlung frühestens am Tag ihrer Buchung

## 2. Beiträge

- [x] 2.1 `previewHouseholds`: Familienrabatt je `periodStart` berechnen und summieren
- [x] 2.2 Beitragslauf ausstellen: Abrechnungen nur für Positionen, die auf eine Rechnung kommen
- [x] 2.3 Summen in der Vorschau speichern; Liste der Läufe liest `preview->'totals'` mit Rückfall für alte Läufe und gruppenbeschränkte Zugänge
- [x] 2.4 Haushaltsregeln einer Vorschau in einer Abfrage laden
- [x] 2.5 Position trägt den Beginn ihres Abrechnungszeitraums (`billingPeriodStart`); der Familienrabatt gruppiert danach statt nach dem Beginn des Teilstücks (Nachprüfung)

## 3. Rechte

- [x] 3.1 `loadForWrite` (Rechnungen) und `changeMandate` (Mandate): ohne Mitglied nur für Zugänge für den ganzen Verein

## 4. Rechnungs-PDF

- [x] 4.1 Steuer je Satz über `vatGroup` wie in der XRechnung

## 5. Tests

- [x] 5.1 `tests/geldKorrekturen.test.ts`: je ein Test für Zahlung in der Zukunft und Storno, Höchstbetrag über drei Monate, Höchstbetrag über einen durch eine Pause geteilten Jahreszeitraum, 0-€-Zeitraum, Zugriffe ohne Mitglied, Steuer im PDF, gespeicherte Summen der Läufe
