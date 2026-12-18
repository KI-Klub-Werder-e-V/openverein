## Why

Ein erweitertes Führungszeugnis bekommt niemand ohne den Verein: Die Behörde stellt es nur aus, wenn die anfordernde Stelle schriftlich bestätigt, dass die Voraussetzungen des § 30a Abs. 1 BZRG vorliegen (§ 30a Abs. 2 BZRG). Und gebührenfrei ist es nur, wenn das Schreiben die ehrenamtliche Tätigkeit für eine gemeinnützige Einrichtung belegt — dann wird die Gebühr 1130 (13 €) gar nicht erst erhoben (Vorbemerkung 1.1.3 des Kostenverzeichnisses, Anlage zu § 4 Abs. 1 JVKostG).

OpenVerein verlangt die Einsicht in das Zeugnis, liefert dem Vorstand aber nichts, womit das Mitglied es überhaupt beantragen kann. Jeder Verein tippt das Schreiben selbst ab, meist nach Mustern der Länder und Verbände, die durchweg noch die alte JVKostO zitieren.

## What Changes

- Neue Spalte `organization.police_check_letter_template` (bis 4000 Zeichen). `null` heißt: der mitgelieferte Standardtext gilt.
- `GET`/`PUT /police-checks/settings` tragen neben der Gültigkeit jetzt den Wortlaut: `letterTemplate` (der geltende Text) und `letterCustom` (ob er ein eigener ist). `letterTemplate: null` setzt auf den Standard zurück, wie bei den Mail-Vorlagen; wird das Feld weggelassen, bleibt der Text unverändert.
- `POST /members/:id/police-checks/letter.pdf` mit der Tätigkeit als Eingabe, `POST /police-checks/letters.pdf` für mehrere Mitglieder in einem PDF (nach Postleitzahl sortiert, auf gerade Seitenzahlen aufgefüllt). Beide brauchen `proofs: write`.
- Das Schreiben ist ein DIN-5008-Brief: Briefkopf, Mitglied im Anschriftenfeld, Name, Geburtsdatum, Anschrift, Tätigkeit, die Aufforderung nach § 30a Abs. 2 BZRG, der Satz zur Gemeinnützigkeit aus dem Freistellungs- oder Feststellungsbescheid, die Bitte um Gebührenfreiheit, Ort und Datum und eine breite Unterschriftenzeile.
- Oberfläche: Knopf „Bestätigungsschreiben“ im Mitglied (nur bei Pflicht aus einer Gruppe), Sammelknopf auf der Liste, Textfeld „Text des Schreibens“ mit Warnungen und „Auf Standard zurücksetzen“.
- Ohne Geburtsdatum wird abgelehnt (409 `birth-date-missing`): die Meldebehörde braucht es zum Zuordnen.
- Das Protokoll hält nur fest, dass Schreiben erzeugt wurden und wie viele — nie für wen, wie überall in diesem Modul.
- Gemeinsamer Briefkopf: `letterhead()`, `facts()` und `fieldLine()` ziehen aus `src/server/sepa/mandateForm.ts` nach `src/server/letterhead.ts`; das Mandatsformular benutzt sie weiter. `downloadPdf()` zieht aus `src/web/components/MandateLetters.tsx` nach `src/web/lib/api.ts`.

Nicht enthalten: Versand per E-Mail (das Schreiben will unterschrieben sein), Ablage als Dokument, eine gespeicherte Tätigkeit pro Person.

## Capabilities

### Modified Capabilities
- `members`: Bestätigungsschreiben für das erweiterte Führungszeugnis.

## Impact

Migration `0139_police_check_letter.sql` (eine Spalte, kein Backfill). Zwei neue API-Routen, zwei geänderte. Keine neue Abhängigkeit. Geändert: `src/shared/policeChecks.ts`, `src/shared/mail.ts` (`fill` nimmt jetzt jede Platzhaltermenge), `src/server/routes/policeChecks.ts`, `src/server/sepa/mandateForm.ts`, `src/web/pages/PoliceChecks.tsx`, `src/web/components/MemberPoliceChecks.tsx`, `src/web/components/MandateLetters.tsx`, `src/web/components/MemberMandate.tsx`, `src/web/pages/Bank.tsx`, `src/web/lib/api.ts`, `src/server/db.ts`. Neu: `src/server/letterhead.ts`, `src/server/members/policeCheckLetter.ts`. Anleitung: Kapitel 2, neuer Abschnitt 10.3.
