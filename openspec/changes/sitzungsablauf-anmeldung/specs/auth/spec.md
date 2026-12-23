## ADDED Requirements

### Requirement: Abgelaufene Sitzung führt zur Anmeldung zurück zur selben Seite
Das System MUSS (SHALL) die Verwaltungsoberfläche sofort abmelden und zur Anmeldeseite führen, wenn der Server eine Anfrage einer angemeldeten Person mit „nicht angemeldet“ (401, Typ `unauthorized`) beantwortet. Es MUSS (SHALL) die Adresse der bisherigen Seite mitgeben und nach der erneuten Anmeldung dorthin zurückführen.

#### Scenario: Sitzung läuft auf einer Seite ab
- **WHEN** die Sitzung endet, während eine Seite offen ist, und die nächste Anfrage mit 401 antwortet
- **THEN** zeigt das System die Anmeldeseite und führt nach der Anmeldung auf die bisherige Seite zurück, auch wenn die Abfrage „wer bin ich?“ den Ablauf zuerst bemerkt

#### Scenario: Bewusst abgemeldet
- **WHEN** jemand „Abmelden“ wählt und sich danach wieder anmeldet
- **THEN** führt das System zur Übersicht und nicht zur Seite, auf der die Person abgemeldet wurde

#### Scenario: Falsches Passwort
- **WHEN** jemand auf der Anmeldeseite ein falsches Passwort eingibt
- **THEN** zeigt das System den Fehler an der Anmeldung und keinen Hinweis auf eine Rückkehr

### Requirement: Link auf eine interne Seite ohne Anmeldung
Das System MUSS (SHALL) eine Person ohne Sitzung, die eine interne Seite öffnet (Link, Lesezeichen, Neuladen), zur Anmeldung führen und danach auf diese Seite. Es DARF NICHT (SHALL NOT) eine Rückkehradresse außerhalb der Anwendung befolgen.

#### Scenario: Link auf eine interne Seite
- **WHEN** jemand ohne Sitzung eine interne Seite öffnet, zum Beispiel `/mitglieder?q=anna`
- **THEN** zeigt das System die Anmeldeseite und führt nach der Anmeldung auf diese Seite

#### Scenario: Fremde Rückkehradresse
- **WHEN** die Anmeldeseite mit einer Rückkehradresse auf eine andere Website oder mit `//` am Anfang geöffnet wird
- **THEN** ignoriert das System sie und führt nach der Anmeldung zur Übersicht
