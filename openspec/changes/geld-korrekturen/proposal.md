## Why

Eine Prüfung der Geldwege hat sechs Fehler gefunden, die Beträge, Buchungen oder Rechte verfälschen: Eine in die Zukunft datierte und dann zurückgenommene Zahlung blockiert das Buchungsjournal, der Familienhöchstbetrag gilt je Lauf statt je Zeitraum, ein 0-€-Zeitraum lässt sich nie wieder abrechnen, gruppenbeschränkte Zugänge können an Rechnungen und Mandaten ohne Mitglied handeln, PDF und E-Rechnung weisen je nach Rundung unterschiedliche Steuer aus, und die Liste der Beitragsläufe lädt jede ganze Vorschau.

## What Changes

- `POST /invoices/:id/payments` lehnt ein Zahlungsdatum nach dem heutigen Tag des Vereins ab (Problem `future-payment`). Der Abgleich datiert das Storno einer Zahlung nie vor ihre Buchung, damit schon gespeicherte Zahlungen mit Datum in der Zukunft das Journal nicht mehr blockieren.
- Der Familienrabatt (Prozent, Höchstbetrag, Kinder frei) wird je Abrechnungszeitraum berechnet und über den Lauf summiert. Jede Position trägt dafür den Beginn ihres Abrechnungszeitraums (`billingPeriodStart`), auch wenn eine Pause oder ein Preiswechsel ihn in mehrere Positionen teilt; ältere Vorschauen ohne das Feld nehmen `periodStart`.
- Beim Ausstellen eines Laufs entstehen Abrechnungen (`assessment`) nur für Positionen, die auf eine Rechnung kommen; ein Zeitraum ohne Rechnung (0 €) bleibt offen.
- Rechnungen ohne Mitglied und Mandate von Zahler:innen ohne Mitgliedschaft lassen sich nur mit einem Zugang für den ganzen Verein ändern.
- Das Rechnungs-PDF weist die Steuer je Satz wie die XRechnung aus: auf die Summe der Positionen des Satzes gerechnet. Die Buchung der Zahlung bleibt unverändert.
- Die Vorschau eines Laufs speichert ihre Summen; die Liste der Läufe liest nur diese (ältere Läufe und gruppenbeschränkte Zugänge rechnen wie bisher). Die Haushaltsregeln einer Vorschau werden in einer Abfrage geladen.

## Capabilities

### Modified Capabilities
- `fees`: Familienrabatt je Zeitraum, 0-€-Zeiträume bleiben offen, gespeicherte Summen der Läufe.
- `invoicing`: kein Zahlungseingang in der Zukunft, Rechnungen ohne Mitglied nur für den ganzen Verein, gleiche Steuer auf PDF und E-Rechnung.
- `bookkeeping`: Storno einer Zahlung nie vor ihrer Buchung.
- `sepa`: Mandate ohne Mitgliedschaft nur für den ganzen Verein.

## Impact

Geändert: `src/server/fees/engine.ts`, `src/server/fees/service.ts`, `src/shared/fees.ts` (optionales Feld `billingPeriodStart` an der Position), `src/server/routes/invoices.ts`, `src/server/routes/fees.ts`, `src/server/routes/sepa.ts`, `src/server/fees/household.ts`, `src/server/ledger/service.ts`, `src/server/invoices/pdf.ts`. Neu: `tests/geldKorrekturen.test.ts`. Keine Migration, keine neue Abhängigkeit, an der API nur das neue optionale Feld der Position. Schon ausgestellte PDFs bleiben unverändert (gespeicherte Bytes).
