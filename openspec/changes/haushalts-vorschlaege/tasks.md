## 1. Datenbank

- [x] 1.1 Migration: `household_suggestion_dismissal` (Verein, Mitglieder-Menge, wer, wann)

## 2. API

- [x] 2.1 `GET /households/suggestions`: Gruppen je `iban_hash`, nur Mitglieder ohne Haushalt, mindestens zwei, abgelehnte ausgenommen
- [x] 2.2 `POST /households/suggestions/dismiss`
- [x] 2.3 403 ohne Einblick in die IBAN: SEPA-Leserecht vereinsweit, IBAN nicht gesperrt, zweiter Faktor — je Rollenzuweisung geprüft
- [x] 2.5 Bestehende Haushalte: fehlende Mitglieder nachtragen statt zweiten Haushalt anlegen; bei zwei Haushalten auf einem Konto schweigen
- [x] 2.4 Tests: Gruppe aus drei Mandaten, Mitglied im Haushalt ausgenommen, Ablehnen wirkt, 403 ohne Feldrecht, fremder Verein unsichtbar

## 3. Oberfläche

- [x] 3.1 Haushalte-Seite: Abschnitt „Mögliche Haushalte“ mit Gruppe, Kontoinhaber, letzten vier Stellen
- [x] 3.2 „Zusammenfassen“ mit vorbelegter zahlender Person, „Zu Familie … hinzufügen“ beim bestehenden Haushalt, „Nicht zusammen“ (nicht „Haushalt anlegen“: so heißt der Knopf der Seite schon)
- [x] 3.3 e2e: Vorschlag erscheint, wird zum Haushalt

## 4. Doku

- [x] 4.1 Anleitung: Abschnitt in Kapitel 3, Hinweis in Kapitel 2
