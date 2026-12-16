## MODIFIED Requirements

### Requirement: Ehrungslisten
Das System MUSS (SHALL) für ein gewähltes Jahr die Mitgliedschaftsjubiläen der am Jubiläumstag zugehörigen Mitglieder (ab 10 Jahren, alle 5 Jahre) und runde Geburtstage auflisten und eine E-Mail an alle aufgeführten Mitglieder der jeweiligen Liste anbieten. Die Jubiläumsliste MUSS zusätzlich nach mehreren gleichzeitig ausgewählten Stufen von 10 bis 100 Jahren in Fünferschritten filterbar sein.

#### Scenario: 25 Jahre
- **WHEN** ein Mitglied am 1. Mai 2002 eingetreten ist
- **THEN** zeigt die Liste 2027 es am 01.05. mit 25 Jahren Mitgliedschaft

#### Scenario: Mehrere Jubiläumsstufen
- **WHEN** für 2027 die Stufen 25, 50 und 75 Jahre gewählt sind
- **THEN** enthält die Jubiläumsliste nur Mitglieder mit einer dieser Stufen im gewählten Jahr, und „E-Mail an alle“ übernimmt genau die Mitglieder aus dieser Liste

#### Scenario: Auswahl zurücksetzen
- **WHEN** die Auswahl der Jubiläumsstufen geleert wird
- **THEN** zeigt die Jubiläumsliste alle Jubiläen des gewählten Jahres

#### Scenario: Ungültiger Jubiläumsfilter
- **WHEN** ein Filterlink ungültige Jubiläumsstufen oder den Jubiläumsparameter mehrfach enthält
- **THEN** zeigt die Oberfläche einen Hinweis und sperrt die Ergebnisanzeige und „E-Mail an alle“ bis zu einer gültigen Auswahl oder einem bewussten Zurücksetzen
- **AND** die öffentliche API lehnt entsprechend ungültige Jubiläumsparameter mit `400` ab

### Requirement: Ansichten speichern nur Listenparameter
Das System MUSS (SHALL) eine gespeicherte Ansicht als Parameter der zugehörigen Liste speichern und jede Listenanfrage unter den eigenen Berechtigungen der betrachtenden Person auswerten, sodass eine geteilte Ansicht jeder Person nur zeigt, was sie sehen darf. Ehrungsansichten MÜSSEN benennbar, privat oder für eine Rolle freigebbar und in der Ehrungsübersicht auswählbar sein. Sie speichern die Jubiläumsstufen und werden auf das aktuell gewählte Kalenderjahr angewendet.

#### Scenario: Trainer öffnet eine geteilte Ansicht
- **WHEN** ein auf die Tennisgruppe beschränkter Trainer eine mit der Trainerrolle geteilte Ansicht öffnet, die nach Mitgliedern im Alter von 10 bis 14 filtert
- **THEN** enthält die Liste nur Tennismitglieder im Alter von 10 bis 14

#### Scenario: Geteilte Ansicht mit einer Facette, die die betrachtende Person nicht nutzen darf
- **WHEN** ein Trainer ohne Rechnungsrechte eine geteilte Ansicht öffnet, die nach offenen Salden filtert
- **THEN** wird die Anfrage mit einer Erklärung abgelehnt, weil schon der Filter offenlegen würde, wer Geld schuldet

#### Scenario: Ehrungsansicht im Folgejahr
- **WHEN** eine Person eine Ansicht mit 25, 50 und 75 Jahren speichert und sie im Folgejahr erneut auswählt
- **THEN** erscheinen die gespeicherten Stufen für das aktuell gewählte Jahr, und die Ansicht ist im Ansichtenwähler der Ehrungsübersicht verfügbar

#### Scenario: Sichtbarkeit einer Ehrungsansicht
- **WHEN** eine Person die gespeicherten Ehrungsansichten öffnet
- **THEN** sieht sie nur eigene oder mit ihrer Rolle im selben Verein geteilte Ehrungsansichten

#### Scenario: Ehrungsansicht mit einer gruppenbeschränkten Rolle
- **WHEN** eine Person eine mit ihr geteilte Ehrungsansicht mit Leserechten für ausgewählte Gruppen anwendet
- **THEN** enthält die Jubiläumsliste ausschließlich passende Mitglieder, die sie mit diesen Leserechten sehen darf
