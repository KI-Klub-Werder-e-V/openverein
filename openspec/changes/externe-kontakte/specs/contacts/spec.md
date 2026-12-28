## Purpose

Externe Personen und Organisationen ohne Mitgliedschaft verwalten und erreichen.

## ADDED Requirements

### Requirement: Externes Adressbuch
Das System MUSS (SHALL) externen Kontakten einen eigenen Menüpunkt mit Suche, Filter, CSV-Import und CSV-Export geben und Änderungen mit vereinsweiten Stammdatenrechten zulassen.

#### Scenario: Mehrere Tags
- **WHEN** die Geschäftsstelle einem Kontakt mehrere eigene Tags zuweist
- **THEN** MUSS (SHALL) das Adressbuch die Tags zur Wiederverwendung, Suche und Filterung anbieten, einzeln entfernbar machen und beim CSV-Austausch erhalten

#### Scenario: Firma archivieren
- **WHEN** die Geschäftsstelle eine Firma mit mehreren Ansprechpartnern deaktiviert oder archiviert
- **THEN** bleibt der Verlauf erhalten und die Firma entfällt bei neuen Empfängerauswahlen

#### Scenario: Kontakte importieren
- **WHEN** eine gültige Kontaktdatei eingelesen wird
- **THEN** entstehen Kontakte ohne Mitgliedschaft im eigenen Verein

#### Scenario: Gleichzeitige Bearbeitung
- **WHEN** eine Änderung eine veraltete Version über If-Match angibt
- **THEN** weist die API die Änderung mit Status 412 zurück und erhält die neueren Angaben

#### Scenario: Beschränkter Zugriff
- **WHEN** eine Person nur für einzelne Gruppen berechtigt ist oder E-Mail, Telefon oder Notizen nicht vereinsweit lesen darf
- **THEN** erhält sie keinen Zugriff auf das Adressbuch

### Requirement: Kontakt als Empfänger
Das System MUSS (SHALL) aktive Kontakte für Rechnungen und E-Mails anbieten und den jeweiligen Verlauf nur mit den zugehörigen vereinsweiten Rechten zeigen.

#### Scenario: Abweichende Anschrift
- **WHEN** eine Rechnung an einen Kontakt mit Rechnungsanschrift ausgestellt wird
- **THEN** bleibt diese Anschrift auch nach Änderungen im ausgestellten Beleg erhalten

#### Scenario: Sammelmail
- **WHEN** mehrere Kontakte ausgewählt werden
- **THEN** berücksichtigt der Versand Adresssperren und doppelte Adressen und protokolliert die Zustellung je Empfänger
