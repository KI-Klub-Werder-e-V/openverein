## 1. Repository

- [x] 1.1 `android/app/src/main/assets/public` und `ios/App/App/public` aus Git entfernen (Dateien bleiben auf der Platte) und in `.gitignore` aufnehmen

## 2. CSV

- [x] 2.1 Eine CSV-Zellfunktion mit Formelschutz in `src/shared/csv.ts` (`csvCell`, `csvQuoted` für Dateien mit immer gequotetem Text)
- [x] 2.2 Verwenden in Mitgliederliste, Anwesenheitsliste, Bestandserhebung, Kontenplan, Komplettexport, Z3-Paket und EÜR-CSV; Beträge bleiben ohne Formelschutz
- [x] 2.3 Test zuerst: Debitor `=1+1` erscheint in `debitoren.csv` des Z3-Pakets als `'=1+1` (`tests/exports.test.ts`)

## 3. Doppelte Hilfsfunktionen

- [x] 3.1 `euro` aus `src/shared/fees.ts` statt gleichlautender Kopien (auch `euroText` in `src/server/invoices/service.ts`)
- [x] 3.2 `FONT`/`FONT_BOLD` aus `src/server/invoices/pdf.ts`
- [x] 3.3 Ein `nameOf` in `src/shared/members.ts`
- [x] 3.4 `ageOn` aus `src/shared/applications.ts` statt `ageAt` und der Kopie in `src/server/fees/engine.ts`
- [x] 3.5 `RECEIVABLE_KINDS` statt der lokalen Menge in `src/server/routes/payers.ts`

## 4. Prüfung

- [x] 4.1 `npm run typecheck`, `npm run lint` und die Tests der geänderten Dateien
