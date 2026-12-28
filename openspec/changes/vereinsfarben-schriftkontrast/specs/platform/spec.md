## MODIFIED Requirements

### Requirement: Freie Vereinsfarben mit Hinweis
Das System MUSS (SHALL) jede Vereinsfarbe im Format `#rrggbb` annehmen und auf individuellen Vereinsflächen die kontrastreichere Schrift aus Schwarz und Weiß für den jeweiligen Hintergrund verwenden. Die Vorschau MUSS den Entwurf sofort anzeigen. Hinweise auf schwachen Kontrast von Akzentmarkierungen dürfen das Speichern nicht verhindern. Die Einstellungen MÜSSEN das aktuelle Logo aus den Vereinsdaten zeigen.

#### Scenario: Sehr helle Akzentfarbe
- **WHEN** ein Admin Gelb als Akzentfarbe wählt
- **THEN** zeigt die Vorschau dunkle Schrift und nach dem Speichern verwenden Akzentflächen dieselbe Farbpaarung.

#### Scenario: Logo austauschen in der Demo
- **WHEN** ein Admin in der Demo ein anderes Logo hochlädt
- **THEN** zeigt die Einstellung sofort das neue Logo

#### Scenario: Dunkler Akzent im dunklen Design
- **WHEN** ein Verein eine dunkle Akzentfarbe verwendet
- **THEN** heben sich Akzent und Hover im dunklen Design mit mindestens 3:1 von der Oberfläche ab und die Schrift richtet sich nach der dargestellten Farbe

#### Scenario: Deaktivierter Primärbutton
- **WHEN** der Mauszeiger über einem deaktivierten oder beschäftigten Primärbutton steht
- **THEN** bleiben Fläche und Schrift gleich und die Deckkraft beträgt 0,55
