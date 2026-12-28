## ADDED Requirements

### Requirement: Aufnahmeantrag mit Haushaltstarif
Das System MUSS (SHALL) gemeinsame Aufnahmeanträge sowie Anträge mit Anschluss an ein bestehendes Mitglied ermöglichen. Die Verwaltung MUSS die Haushaltszuordnung und den Tarifwechsel vor der Aufnahme bestätigen und Mindest- und Höchstzahl prüfen.

#### Scenario: Anschluss an ein bestehendes Mitglied
- **WHEN** die Geschäftsstelle das bestehende Mitglied zuordnet und den Antrag annimmt
- **THEN** bleiben beide Personen eigenständige Mitglieder im selben Haushalt mit einem gemeinsam abgerechneten Haushaltstarif

#### Scenario: Gemeinsame Neuaufnahme
- **WHEN** die Geschäftsstelle einen vollständigen gemeinsamen Antrag annimmt
- **THEN** werden die Personen, die zahlende Person und der Haushaltstarif in einer Transaktion verknüpft

#### Scenario: Partnertarif mit genau zwei Mitgliedern
- **WHEN** ein Partnertarif mit Mindest- und Höchstzahl zwei gewählt ist
- **THEN** bietet das Formular genau eine weitere Person an und der Server weist größere Anträge oder Haushaltszuordnungen ab
