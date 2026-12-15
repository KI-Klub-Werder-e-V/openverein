## 1. Datenbank

- [x] 1.1 Migration: `household_suggestion_dismissal` (Verein, Mitglieder-Menge, wer, wann)

## 2. API

- [x] 2.1 `GET /households/suggestions`: Gruppen je `iban_hash`, nur Mitglieder ohne Haushalt, mindestens zwei, abgelehnte ausgenommen
- [x] 2.2 `POST /households/suggestions/dismiss`
- [x] 2.3 403, wenn der Rolle das Feld IBAN verborgen ist
- [x] 2.4 Tests: Gruppe aus drei Mandaten, Mitglied im Haushalt ausgenommen, Ablehnen wirkt, 403 ohne Feldrecht, fremder Verein unsichtbar

## 3. Oberfläche

- [x] 3.1 Haushalte-Seite: Abschnitt „Mögliche Haushalte“ mit Gruppe, Kontoinhaber, letzten vier Stellen
- [x] 3.2 „Zusammenfassen“ mit vorbelegter zahlender Person, „Nicht zusammen“ (nicht „Haushalt anlegen“: so heißt der Knopf der Seite schon)
- [x] 3.3 e2e: Vorschlag erscheint, wird zum Haushalt

## 4. Doku

- [x] 4.1 Anleitung: Abschnitt in Kapitel 3, Hinweis in Kapitel 2
