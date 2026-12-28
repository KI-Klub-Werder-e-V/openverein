## Why

Eine Sparkasse hat die Lastschrifteinzug-Datei als eigenen Sammelauftrag übernommen und eine Sammelgutschrift ohne die Referenzen von OpenVerein gebucht (Betrag = Kontrollsumme, Text „ANZAHL 49“). Die Gutschrift wurde nicht zugeordnet:

- Sie war am 17.12. gebucht, Einzugsdatum und Wertstellung am 21.12. Die Regel für Sammelgutschriften las nur das Buchungsdatum und verlangte „Einzugsdatum oder später“.
- Im selben Import kam die Rücklastschrift einer Position. Weil die Gutschrift früher datiert ist, wurde sie zuerst abgelehnt, dann wurde die Position zurückgegeben. Die Regel verlangte, dass alle Positionen der Datei noch offen sind. Ein erneuter Lauf fand deshalb nichts mehr.
- Von Hand ging es nicht: Die Rechnungen stecken in einem laufenden Einzug (409 `in-collection`), und nur Rücklastschriften ließen sich von Hand einer Position zuordnen.

## What Changes

- Die automatische Zuordnung einer Sammelgutschrift prüft das **Zeitfenster** (Einzugsdatum bis zehn Tage danach) für Buchungsdatum **oder** Wertstellung.
- Sie akzeptiert **Dateien mit zurückgegebenen Positionen**, wenn der Betrag genau die Summe aller Positionen ist (die Bank hat voll gutgeschrieben, die Rückgabe kommt einzeln). Eine Gutschrift nur über die übrigen Positionen wird nicht zugeordnet: Mit der eigenen Rücklastschrift hätte die Bank weniger bewegt, als beglichen würde. Beglichen werden die offenen Positionen; zurückgegebene Rechnungen bleiben offen. Die Zahlung der zurückgegebenen Position wird auf die Gutschrift gebucht und am Tag der Rücklastschrift zurückgebucht, damit jede Periode stimmt.
- Neu: **Sammelgutschrift von Hand einer Einzugsdatei zuordnen.** `GET /bank-transactions/:id/collection-files` listet die Dateien des Kontos, die noch auf eine Gutschrift warten, mit Angabe, ob der Betrag passt. `POST /bank-transactions/:id/collection` ordnet zu. Es gelten dieselben Betragsregeln und Prüfungen wie in der automatischen Zuordnung, nur ohne Zeitfenster.
- Die Abgleich-Ansicht bekommt bei Gutschriften den Eintrag „Einem Lastschrifteinzug zuordnen“.

Nicht enthalten: Abgleich über Betrag und Anzahl, wenn der Betrag nicht zur Datei passt; Auswertung der Sammlerreferenz der Bank; Aufteilen einer Gutschrift auf mehrere Dateien.

## Capabilities

### Modified Capabilities
- `sepa`: Sammelgutschrift einer Einzugsdatei, automatisch und von Hand.

## Impact

- `src/server/banking/matching.ts` (Regel 3, `fileSettlement`, `settleItems` exportiert), `src/server/routes/banking.ts`, `src/shared/sepa.ts`
- `src/web/pages/BankReconciliation.tsx`
- Keine Migration. Anleitung (Bank), Werkzeugliste neu erzeugt.
