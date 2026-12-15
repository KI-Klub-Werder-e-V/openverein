## REMOVED Requirements

### Requirement: Öffentliche Demo im Aussehen von OpenVerein
**Reason**: Die Demo sperrte Farben und Logo; Besucher:innen sollen sie ausprobieren können (Tim, 15.12.2026).
**Migration**: Ersetzt durch „Öffentliche Demo: Anmeldeseiten im Aussehen von OpenVerein“.

## ADDED Requirements

### Requirement: Öffentliche Demo: Anmeldeseiten im Aussehen von OpenVerein
Im Demo-Modus MUSS (SHALL) das System auf den Anmeldeseiten und im Mitgliederportal OpenVereins eigenes Aussehen zeigen (Name „OpenVerein“, Standardfarben, kein Logo) und Änderungen am Portalnamen ablehnen. Vereinsfarben und Logo DÜRFEN in der Demo geändert werden; die Verwaltung MUSS sie dann zeigen. Das Logo der Demo DARF nur an angemeldete Besucher:innen ausgeliefert werden; alle anderen Uploads bleiben in der Demo gesperrt. Die Anmeldeseite des Mitgliederportals MUSS (SHALL) im Demo-Modus die E-Mail-Adresse eines Demo-Mitglieds eintragen.

#### Scenario: Anmeldeseite der Demo
- **WHEN** eine Besucher:in die Anmeldeseite der öffentlichen Demo öffnet
- **THEN** steht dort „OpenVerein“ in den Standardfarben, nicht der Name des Demo-Vereins, auch wenn jemand die Vereinsfarben geändert hat

#### Scenario: Farben in der Demo ausprobieren
- **WHEN** jemand in der öffentlichen Demo die Hauptfarbe des Vereins ändert
- **THEN** übernimmt das System sie, und die Verwaltung zeigt sie bis zum nächsten Zurücksetzen der Demo

#### Scenario: Als Mitglied in die Demo
- **WHEN** eine Besucher:in die Anmeldeseite des Mitgliederportals der Demo öffnet
- **THEN** ist die Adresse eines Demo-Mitglieds eingetragen, und nach „Code schicken“ steht der Code im Feld

### Requirement: Freie Vereinsfarben mit Hinweis
Das System MUSS (SHALL) jede Vereinsfarbe im Format `#rrggbb` annehmen. Erreicht die Schrift, die OpenVerein auf die Farbe setzt, weniger als 4,5:1 Kontrast, MUSS die Einstellung darauf hinweisen, DARF das Speichern aber NICHT verhindern. Die Einstellungen MÜSSEN das aktuelle Logo aus den Vereinsdaten zeigen, unabhängig vom Aussehen der Anmeldeseiten.

#### Scenario: Sehr helle Akzentfarbe
- **WHEN** ein Admin Gelb als Akzentfarbe wählt
- **THEN** steht neben der Farbe „Sehr hell: …“, und „Übernehmen“ speichert sie trotzdem

#### Scenario: Logo austauschen in der Demo
- **WHEN** ein Admin in der Demo ein anderes Logo hochlädt
- **THEN** zeigt die Einstellung sofort das neue Logo
