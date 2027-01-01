## ADDED Requirements

### Requirement: Erweiterungspunkte für Ableger
Das System MUSS (SHALL) Code eines Ablegers unter `src/cloud` einbinden, ohne dass der Ableger gemeinsame Dateien ändert. Auf dem Server MUSS eine Erweiterung ein Plugin, stündliche Arbeit, zusätzliche Migrationen, eine Prüfung der Konfiguration sowie Grenzen anmelden können; in der Weboberfläche eigene Seiten, Menüeinträge und Hinweise. Ohne `src/cloud` DARF sich nichts ändern.

#### Scenario: Ohne Ableger
- **WHEN** es `src/cloud` nicht gibt
- **THEN** startet OpenVerein ohne Erweiterung, und keine Anfrage wird begrenzt oder abgelehnt

#### Scenario: Migrationen des Ablegers
- **WHEN** eine Erweiterung einen Ordner mit Migrationen nennt
- **THEN** laufen sie nach den eingebauten, und ein doppelter Dateiname bricht den Start mit einer Meldung ab

#### Scenario: Falsche Konfiguration
- **WHEN** die Konfigurationsprüfung einer Erweiterung einen Fehler meldet
- **THEN** startet der Server nicht und nennt die Meldung

#### Scenario: Stündliche Arbeit scheitert oder hängt
- **WHEN** die stündliche Arbeit einer Erweiterung einen Fehler wirft oder nicht endet
- **THEN** laufen der Server, der Versand, die Aufträge und die anderen Erweiterungen weiter, das Protokoll nennt die Erweiterung, und ihre Arbeit startet nicht noch einmal, solange der letzte Lauf andauert

### Requirement: Grenzen und Lesemodus durch Erweiterungen
Das System MUSS (SHALL) Erweiterungen vor jedem Hochladen einer Datei mit deren Größe und vor jeder schreibenden API-Anfrage fragen. Lehnt eine Erweiterung ab, MUSS die Anfrage mit ihrer Fehlermeldung enden, ohne etwas zu speichern. Lesende Anfragen DÜRFEN NICHT gefragt werden.

#### Scenario: Speicher voll
- **WHEN** eine Erweiterung das Hochladen ablehnt
- **THEN** bekommt die Nutzer:in deren Meldung, und die Datei wird nicht gespeichert

#### Scenario: Nur lesbar
- **WHEN** eine Erweiterung schreibende Anfragen ablehnt
- **THEN** scheitert das Anlegen einer Gruppe mit deren Meldung, und die Gruppenliste lässt sich weiter abrufen
