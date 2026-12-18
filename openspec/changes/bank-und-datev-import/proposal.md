## Why

Eine Prüfung hat zwei Fehler beim Einlesen gefunden, die falsche Beträge ins Journal bringen:

- Bank-CSV: Ein Betrag wie „1.234“ wurde als 1,234 € gelesen, weil der letzte Trenner immer als Dezimalzeichen galt. Exporte mit getrennter Soll/Haben-Spalte (Betrag immer positiv, Vorzeichen in „S“/„H“) kamen alle als Eingänge an.
- DATEV-Import: Steht das Bankkonto als Gegenkonto und trägt die Zeile einen BU-Schlüssel, ging der Nettobetrag auf die Bank und der volle Betrag auf das Erlös- oder Aufwandskonto. Bankstand, EÜR und Umsatzsteuer waren falsch.

## What Changes

- Bank-CSV: Ein Trenner, dem genau drei Ziffern und nichts mehr folgen, ist ein Tausendertrenner (`1.234` → 1.234,00 €, `-2.500` → −2.500,00 €). `1.234,56`, `1234.56` und `1,234.56` bleiben wie bisher.
- Bank-CSV: Hat die Datei eine Spalte „Soll/Haben“ (auch „S/H“, „Soll/Haben-Kennzeichen“), bestimmt sie das Vorzeichen: S ist Ausgang (negativ), H Eingang (positiv). Ein anderer Wert macht die Zeile ungültig; sie wird übersprungen und in der Warnung mitgezählt.
- DATEV-Import: Netto und Steuer gehen immer auf die Seite, die kein Geldkonto ist, gleich ob das Geldkonto als Konto oder als Gegenkonto steht. Das Geldkonto erhält den vollen Betrag.

## Capabilities

### New Capabilities
<!-- keine -->

### Modified Capabilities
- `banking`: Beträge und Vorzeichen in Bank-CSV-Dateien.
- `bookkeeping`: DATEV-Buchungsstapel bucht Netto und Steuer auf die Seite ohne Geldkonto.

## Impact

Geändert: `src/server/banking/csv.ts`, `src/server/routes/ledgerImports.ts`. Neue Tests in `src/server/banking/csv.test.ts` und `tests/datevImport.test.ts`, neue Testdatei `tests/fixtures/datev/EXTF_Bank_als_Gegenkonto.csv`. Keine Migration, keine API-Änderung, keine neue Abhängigkeit. Schon importierte Buchungen bleiben, wie sie sind; wer betroffen ist, rollt den DATEV-Import zurück und liest ihn neu ein.
