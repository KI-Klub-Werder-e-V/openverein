# 7. Begriffe: App, API und MCP

Dieses Kapitel ordnet die Wörter der App den Namen in der API und im MCP-Server zu. Die App spricht Deutsch, die API Englisch. Ein KI-Assistent, der beides kennt, findet so zu jedem Menüpunkt den passenden Aufruf.

Die MCP-Werkzeuge heißen wie die Operationen der API (Kapitel 9). `getMembers` ist also `GET /api/v1/members`.

## 7.1 Bereiche

| In der App | In der API (`/api/v1/…`) | Was es ist |
|---|---|---|
| Mitglied | `members` | Eine Person mit Mitgliedschaft, auch Antrag oder Ehemalige |
| Gruppe, Abteilung | `groups`, `group-memberships` | Gruppe mit Mitgliedern ab einem Datum |
| Haushalt | `households` | Mitglieder mit einer zahlenden Person und Familienrabatt |
| Eigene Felder | `custom-fields` | Zusätzliche Felder am Mitglied |
| Aufnahmeformular, Aufnahmeantrag | `application-forms`, `applications` | Online-Antrag und was daraus eingeht |
| Änderungswunsch, Kündigung aus dem Portal | `change-requests` | Was Mitglieder im Portal einreichen |
| Beitrag, Beitragsart | `fee-plans` | Ein Beitrag mit Preisverlauf |
| Beitrag zuordnen | `fee-assignments` | Ein Beitrag an einem Mitglied, ab einem Datum |
| Pause, Ermäßigung | `fee-adjustments` | Zeitraum ohne oder mit weniger Beitrag |
| Beitragslauf | `fee-runs`, `fee-schedule` | Erzeugt die Beitragsrechnungen für einen Zeitraum |
| Rechnung | `invoices` | Beitrags- oder Einzelrechnung |
| Angebot | `offers` | Angebot, das zur Rechnung werden kann |
| Artikel | `articles` | Vorlage für Rechnungspositionen |
| Zahlung zuordnen, Ausbuchen | `allocations` | Verbindung zwischen Zahlung und Rechnung |
| Mahnung, Mahnstufe | `dunning` | Rechnungen, die die nächste Stufe erreicht haben |
| SEPA-Mandat | `mandates` | Erlaubnis zur Lastschrift |
| Lastschrift-Einzug | `collection-runs` | SEPA-Datei für die Bank |
| Vorabankündigung | `prenotifications` | Ankündigung vor dem Einzug |
| Bankkonto | `bank-accounts` | Konto des Vereins mit Saldo |
| Kontoauszug einlesen | `bank-imports` | Eine eingelesene CAMT.053- oder CSV-Datei |
| Kontobewegung | `bank-transactions` | Eine Zeile vom Kontoauszug |
| Buchungsregel | `bank-rules` | Regel, die Kontobewegungen von selbst bucht |
| Kontenplan, Konto | `ledger/accounts` | Konten der Buchhaltung (keine SKR-Nummern) |
| Buchen | `ledger/bookings` | Einnahme, Ausgabe oder Umbuchung anlegen |
| Journal, Buchung | `ledger/entries` | Gebuchte Einträge; Storno ist eine Gegenbuchung |
| Kassenbuch | `ledger/cash-book` | Barkasse |
| Haushaltsplan | `ledger/budget` | Geplante Einnahmen und Ausgaben |
| Beleg | `receipts` | Belegdatei, 8 Jahre aufbewahrt |
| Auslage | `expense-claims` | Erstattungsantrag eines Mitglieds |
| Pauschale | `allowances` | Übungsleiter- und Ehrenamtspauschale |
| Spende, Zuwendungsbestätigung | `donations`, `donation-receipts` | Spenden und ihre Bestätigungen |
| Kalender, Termin | `calendars`, `events` | Termine, auch als ICS-Abo (`ics`) |
| E-Mail, Rundschreiben | `messages`, `mail-templates`, `deliveries` | Versand, Vorlagen, Zustellung |
| Umfrage | `polls` | Umfrage mit Ergebnis |
| Dokumente, Ordner | `files`, `folders` | Dateiablage |
| Inventar | `inventory` | Gegenstände und Ausleihen |
| Versammlung | `assemblies` | Mitgliederversammlung mit Tagesordnung |
| Führungszeugnisse | `police-checks` | Erweiterte Führungszeugnisse nach § 72a SGB VIII |
| Datenschutz, Einwilligung | `persons`, `consents`, `privacy` | Einwilligungen, Löschfristen, Anonymisierung |
| Aufgaben | `tasks` | Aufgaben im Verein |
| Hintergrundaufgabe | `jobs` | Lange Vorgänge, etwa Sammelaktionen über 100 Mitglieder |
| Gesamtexport | `exports` | Alle Daten und Dateien als ZIP |
| Zugang | `users` | Anmeldung für die Verwaltung |
| Rolle | `roles` | Rechte je Bereich: „Kein Zugriff“, „Lesen“, „Schreiben“ |
| Protokoll | `audit-events` | Wer hat wann was geändert |
| Webhook | `webhooks` | Meldet Änderungen an eine fremde Adresse |
| Mitgliederportal | `portal/…` | Alles, was ein Mitglied selbst sieht und tut |

## 7.2 Status eines Mitglieds

| In der App | In der API (`status`) |
|---|---|
| „Antrag“ | `applicant` |
| „Künftig“ | `future` |
| „Aktiv“ | `active` |
| „Gekündigt“ | `resigned` |
| „Ehemalig“ | `former` |
| „Abgelehnt“ | `rejected` |

## 7.3 Sphären

| In der App | In der API (`sphere`) |
|---|---|
| „Ideeller Bereich“ | `ideell` |
| „Vermögensverwaltung“ | `vermoegen` |
| „Zweckbetrieb“ | `zweck` |
| „Wirtschaftlicher Geschäftsbetrieb“ | `wirtschaft` |

## 7.4 Rechte in Rollen und Tokens

Die Rechte einer Rolle gelten je Bereich. Die Bereiche heißen in der API: `members` (Mitglieder), `groups` (Gruppen), `fees` (Beiträge), `invoices` (Rechnungen), `sepa` (SEPA), `banking` (Bank), `ledger` (Buchhaltung), `donations` (Spenden), `communication` (Kommunikation), `documents` (Dokumente), `events` (Termine), `settings` (Einstellungen), `audit` (Protokoll), `imports` (Import und Export), `api` (API), `proofs` (Führungszeugnisse).

| Token | Beginnt mit | Handelt als |
|---|---|---|
| Agenten-Token | `ov_pat_` | Die Person, die es erstellt hat, mit ihren Rechten oder weniger |
| Agenten-Token für Mitglieder | `ov_mpt_` | Das Mitglied im Portal |
| API-Schlüssel | `ov_` | Eine Rolle, nicht eine Person |

„Nur lesen“ heißt in der API `read`, „Lesen und ändern“ heißt `write`.

## 7.5 Regeln der API

- Beträge sind ganze Cent: 12,50 € ist `1250`.
- Daten sind `JJJJ-MM-TT`, zum Beispiel `2026-12-31`.
- Ändern (`PATCH`) braucht den Header `If-Match` mit der Version aus der letzten Antwort.
- Aktionen mit Geld (Rechnungen, Zahlungen, Beitragsläufe, Einzüge, Buchungen, Spenden, Zuwendungsbestätigungen, DATEV-Exporte) brauchen den Header `Idempotency-Key`. Derselbe Schlüssel liefert 24 Stunden lang die erste Antwort, statt doppelt zu buchen.
- Fehler kommen im Format RFC 9457 mit `title` und `detail` auf Deutsch. Kapitel 8 nennt die häufigen.

## 7.6 Was OpenVerein nicht macht

- OpenVerein verbindet sich nicht mit der Bank. Kontoauszüge liest Du als Datei ein, SEPA-Dateien lädst Du selbst im Online-Banking hoch.
- OpenVerein zieht kein Geld ein und überweist nichts. Die Bank führt nur aus, was Du hochlädst.
- OpenVerein meldet nichts an das Finanzamt. Für die Steuerberatung gibt es den DATEV-Export (Kapitel 5).
- Ein KI-Assistent über MCP kann nie mehr als die Person, der das Token gehört. Geld-Aktionen mit zweitem Faktor gehen nur im Browser.
- Was im Einzelnen fehlt, steht in den Kapiteln 1 bis 6 als „Das kann OpenVerein noch nicht.“
