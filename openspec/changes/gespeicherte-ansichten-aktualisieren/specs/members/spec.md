## ADDED Requirements

### Requirement: Eigene gespeicherte Ansichten aktualisieren
Das System MUSS (SHALL) in jedem Ansichtsbereich erlauben, die Filter einer eigenen gespeicherten Ansicht über die öffentliche API und in der Oberfläche zu aktualisieren. Die Oberfläche MUSS das Überschreiben ausdrücklich bestätigen lassen. Die Änderung MUSS auf die eigenen Ansichten im aktuellen Verein und Bereich beschränkt sein. Name, ID, Eigentümerschaft, Rollenfreigabe und Erstellungsdatum MÜSSEN erhalten bleiben.

#### Scenario: Ausgewählte Ansicht mit geänderten Filtern aktualisieren
- **WHEN** eine Person eine eigene Ansicht auswählt, die Filter ändert und „Ansicht aktualisieren“ bestätigt
- **THEN** speichert das System die aktuellen Filter für die ausgewählte Ansicht mit ihrer bisherigen ID und ihren übrigen Eigenschaften
- **AND** die Oberfläche bestätigt die erfolgreiche Aktualisierung

#### Scenario: Eigene Ansicht direkt nach dem Speichern
- **WHEN** eine Person eine Ansicht anlegt
- **THEN** bleibt die neue Ansicht für folgende Filteränderungen ausgewählt

#### Scenario: Mitgliederliste erneut laden
- **WHEN** eine Person eine eigene Mitgliederansicht auswählt, die Seite neu lädt und anschließend einen Filter ändert
- **THEN** bleibt dieselbe Ansicht als Ziel der Aktualisierung ausgewählt
- **AND** die geteilte Filteradresse enthält keine Ansichts-ID

#### Scenario: Keine eigene Ansicht ausgewählt
- **WHEN** keine eigene Ansicht ausgewählt ist, auch wenn die Filter zu einer gespeicherten Ansicht passen
- **THEN** bleibt die direkte Aktion „Ansicht aktualisieren“ im Ansichtenmenü ausgeblendet

#### Scenario: Gespeicherte Filter sind unverändert
- **WHEN** eine Person eine eigene Ansicht auswählt und die Filter unverändert sind oder auf die gespeicherten Werte zurückgesetzt werden
- **THEN** bleibt „Ansicht aktualisieren“ ausgeblendet

#### Scenario: Aktualisierung abbrechen
- **WHEN** eine Person die Bestätigung abbricht
- **THEN** bleiben die gespeicherten Filter erhalten und die geänderten Filter stehen weiterhin in der Oberfläche zur Verfügung

#### Scenario: Geteilte fremde Ansicht
- **WHEN** eine Person versucht, eine Ansicht einer anderen Person zu aktualisieren, die mit ihrer Rolle geteilt ist
- **THEN** weist die API die Änderung auch bei Einstellungs-Schreibrechten zurück

#### Scenario: Falscher Verein oder Ansichtsbereich
- **WHEN** ein Änderungsaufruf eine Ansichts-ID aus einem anderen Verein oder Ansichtsbereich verwendet
- **THEN** weist die API die Änderung zurück

### Requirement: Eindeutige Namen für neue eigene Ansichten
Das System MUSS (SHALL) das Anlegen einer eigenen Ansicht ablehnen, wenn dieselbe Person im gleichen Verein und Ansichtsbereich bereits eine Ansicht mit gleichem Namen besitzt. Der Vergleich MUSS Leerraum an den Rändern sowie Groß- und Kleinschreibung ignorieren. Die API MUSS den Konflikt melden. Die Oberfläche MUSS die Aktualisierung einer vorhandenen Ansicht oder die Eingabe eines anderen Namens anbieten.

#### Scenario: Name bereits vorhanden
- **WHEN** „vereinSEHRUNGEN“ angelegt wird und bereits eine eigene Ansicht „Vereinsehrungen“ im selben Bereich besteht
- **THEN** antwortet die API mit `409 Conflict` und die Oberfläche fragt „Eine Ansicht mit diesem Namen existiert bereits. Möchtest du die bestehende Ansicht aktualisieren?“
- **AND** die Person kann die Aktualisierung bestätigen oder im vorhandenen Formular einen anderen Namen eingeben

#### Scenario: Gleichzeitiges Anlegen
- **WHEN** gleichzeitig mehrere Anfragen einer Person für denselben neuen Namen im gleichen Verein und Ansichtsbereich eingehen
- **THEN** wird höchstens eine Ansicht angelegt

#### Scenario: Gleicher Name in unabhängigem Kontext
- **WHEN** derselbe Name nur bei anderen Eigentümer:innen, in anderen Vereinen oder in anderen Ansichtsbereichen vorhanden ist
- **THEN** kann die neue Ansicht angelegt werden

#### Scenario: Mehrere bereits vorhandene gleichnamige Ansichten
- **WHEN** mehrere eigene Bestandsansichten im selben Bereich den eingegebenen Namen haben
- **THEN** bleiben alle erhalten und die Oberfläche verlangt vor der Bestätigung die eindeutige Auswahl der zu aktualisierenden Ansicht
- **AND** beim Bestätigen ändern sich ausschließlich die Filter der gewählten Ansicht
