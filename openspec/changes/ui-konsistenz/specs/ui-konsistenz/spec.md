## Purpose

Wiederkehrende Steuerelemente der Webanwendung bleiben über Fachbereiche und Eingabegeräte hinweg erkennbar und bedienbar.

## ADDED Requirements

### Requirement: Einheitliche Aktionen und Listen
Die Webanwendung SHALL primäre Anlegeaktionen in Seitenköpfen mit gleichem Plus-Symbol und gleicher Bedienhöhe zeigen und beim Nachladen einen eindeutigen Wartezustand anzeigen.

#### Scenario: Anlegen mit Maus oder Touch
- **WHEN** Du Mitglieder und Gruppen mit demselben Gerät öffnest
- **THEN** beide Anlegeaktionen verwenden dieselbe Schaltflächengestaltung und auf Touchgeräten mindestens 44 Pixel Höhe

#### Scenario: Nachladen
- **WHEN** eine weitere Seite angefordert wurde
- **THEN** die Nachladeaktion signalisiert Beschäftigung und lässt sich währenddessen nicht erneut auslösen

### Requirement: Bedienbare Rückmeldungen
Die Oberfläche SHALL Feldfehler lesbar und zugeordnet darstellen sowie Aktionen ohne Maus zugänglich halten.

#### Scenario: Fehler statt Hinweis
- **WHEN** ein Text- oder Betragsfeld mit Hinweis einen Validierungsfehler zeigt
- **THEN** seine zugängliche Beschreibung verweist auf die sichtbare Fehlermeldung

#### Scenario: Schmale Ansicht
- **WHEN** Du die Verwaltung auf einem schmalen Touchgerät verwendest
- **THEN** Seitenaktionen und Sheet-Füße können umbrechen, Tabellen scrollen lokal und Zeilenaktionen sind ohne Hover sichtbar
