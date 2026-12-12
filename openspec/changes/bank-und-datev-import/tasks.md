## 1. Bank-CSV

- [x] 1.1 Test: `1.234` → 123400 Cent, `-2.500` → −250000 Cent, `1.234,56` und `1234.56` unverändert
- [x] 1.2 Tausendertrenner in `parseAmount` (`src/server/banking/csv.ts`) erkennen
- [x] 1.3 Test: `120,00` mit `S` → −12000 Cent, `H` positiv, unbekannter Wert überspringt die Zeile
- [x] 1.4 Soll/Haben-Spalte erkennen und das Vorzeichen daraus setzen

## 2. DATEV-Import

- [x] 2.1 Testdatei `tests/fixtures/datev/EXTF_Bank_als_Gegenkonto.csv` und Test in `tests/datevImport.test.ts`: Bank als Gegenkonto mit BU-Schlüssel 3 und 9
- [x] 2.2 Netto und Steuer in `src/server/routes/ledgerImports.ts` auf die Seite ohne Geldkonto buchen

## 3. Prüfung

- [x] 3.1 `npm run typecheck`, `npm run lint`, betroffene Tests
