## ADDED Requirements

### Requirement: Tagesordnung nachträglich ändern
Das System MUSS (SHALL) es erlauben, Tagesordnungspunkte bis zum Abschluss einer Versammlung hinzuzufügen, zu entfernen, zu verschieben und ihre Abstimmung an- oder abzuwählen. Nach dem Versand der Einladung MUSS (SHALL) es dafür eine ausdrückliche Bestätigung verlangen und sie protokollieren. Eingetragene Ergebnisse DÜRFEN NICHT (SHALL NOT) durch eine Änderung der Tagesordnung verloren gehen.

#### Scenario: Antrag nach der Einladung
- **WHEN** der Schriftführer nach dem Versand der Einladung einen Punkt ergänzt, ohne die Änderung zu bestätigen
- **THEN** lehnt das System die Änderung ab und nennt den Grund
- **AND** mit der Bestätigung wird der Punkt gespeichert und die Änderung protokolliert

#### Scenario: Punkt mit Ergebnis
- **WHEN** jemand einen Punkt entfernt, zu dem schon Stimmen eingetragen sind
- **THEN** lehnt das System das ab, und das Ergebnis bleibt erhalten

#### Scenario: Reihenfolge ändern
- **WHEN** ein Punkt mit eingetragenem Beschluss nach oben verschoben wird
- **THEN** behält er Stimmen und Beschluss und bekommt die neue Nummer

#### Scenario: Zwei Personen ändern gleichzeitig
- **WHEN** jemand eine Tagesordnung speichert, die eine andere Person seit dem Laden geändert hat
- **THEN** lehnt das System die Änderung ab, statt die fremden Punkte zu überschreiben
