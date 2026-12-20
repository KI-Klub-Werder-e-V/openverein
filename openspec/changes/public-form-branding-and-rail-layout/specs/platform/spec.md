# Spec Delta

## ADDED Requirements

### Requirement: Vereinsfarben in öffentlichen Aufnahmeformularen
Öffentliche Aufnahmeformulare MÜSSEN (SHALL) die Vereinsfarben für primäre Aktionen wie „Antrag abschicken“ verwenden. Die Schaltfläche MUSS (SHALL) dieselbe Akzentfarbe und den passenden Hover-Zustand wie primäre Schaltflächen in der Anwendung verwenden; ohne konfigurierte Vereinsfarbe gelten die Standardfarben.

#### Scenario: Vereinsfarbe auf dem Aufnahmeformular
- **WHEN** ein Verein eine eigene Akzentfarbe konfiguriert hat und jemand sein Aufnahmeformular öffnet
- **THEN** hat „Antrag abschicken“ dieselbe Akzentfarbe wie primäre Schaltflächen der angemeldeten Anwendung

#### Scenario: Standardfarbe ohne Vereinsanpassung
- **WHEN** ein Verein keine eigene Akzentfarbe konfiguriert hat
- **THEN** verwendet „Antrag abschicken“ die Standard-Aktionsfarbe von OpenVerein

### Requirement: Vollständige Fußnavigation der Seitenleiste
Die ausgeklappte Desktop-Seitenleiste MUSS (SHALL) Einstellungen, Hilfe und Abmelden bei ihrer festen Breite vollständig sichtbar und bedienbar halten. Einträge MÜSSEN (SHALL) bei Bedarf umbrechen oder sich anderweitig anpassen, ohne aus der Leiste herauszuragen.

#### Scenario: Fußnavigation bei schmaler Seitenleiste
- **WHEN** die ausgeklappte Seitenleiste Einstellungen, Hilfe und Abmelden enthält
- **THEN** bleiben alle drei Einträge vollständig innerhalb der Leiste sichtbar und per Tastatur und Maus erreichbar
