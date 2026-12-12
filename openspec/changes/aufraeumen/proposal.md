## Why

Das Audit (Befund 18) fand Ballast im Repository: die gebauten Web-Bündel der Mobil-Apps (`android/app/src/main/assets/public`, `ios/App/App/public`) liegen veraltet in Git, und Hilfsfunktionen wie Euro-Formatierung, Schriftpfade, Namensaufbau, Altersberechnung und CSV-Zellen existieren mehrfach. Bei den CSV-Zellen ist das ein Sicherheitsproblem: Nur einige Kopien schützen vor Formel-Injektion. In der GoBD-Datenträgerüberlassung (Z3) und in der EÜR-CSV kann ein Name wie `=1+1` als Formel ausgeführt werden, sobald die Datei in einer Tabellenkalkulation geöffnet wird.

## What Changes

- Die Mobil-Bündel werden aus Git entfernt und ignoriert; `npx cap sync` erzeugt sie beim Bauen neu.
- Eine einzige CSV-Zellfunktion (`src/shared/csv.ts`) mit Formelschutz für Text (`=`, `+`, `-`, `@`, Tab, CR am Anfang bekommen ein `'` vorangestellt). Sie gilt für Mitgliederliste, Anwesenheitsliste, Bestandserhebung, Kontenplan, Komplettexport, Z3-Paket und EÜR-CSV. Beträge bleiben ungeschützt, damit negative Beträge Zahlen bleiben.
- Doppelte Hilfsfunktionen werden zusammengelegt: `euro` (aus `src/shared/fees.ts`), `FONT`/`FONT_BOLD` (aus `src/server/invoices/pdf.ts`), `nameOf` (nach `src/shared/members.ts`), `ageOn` (aus `src/shared/applications.ts`), `RECEIVABLE_KINDS` (aus `src/server/invoices/service.ts`).

Kein anderes Verhalten ändert sich.

## Capabilities

### Modified Capabilities
- `api`: CSV-Ausgaben schützen Textzellen vor Formel-Injektion.

## Impact

Neu: `src/shared/csv.ts`. Geändert: CSV-Routen (`members`, `events`, `reports`, `ledgerImports`, `exports`), `src/server/exports/full.ts`, `src/web/pages/Ledger.tsx` sowie die Dateien mit doppelten Hilfsfunktionen. `.gitignore` um beide Mobil-Bündel ergänzt. Keine Migration, keine neue Abhängigkeit.
