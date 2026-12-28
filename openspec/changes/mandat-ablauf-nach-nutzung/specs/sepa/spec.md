## ADDED Requirements

### Requirement: Ablauf nach 36 Monaten ohne Lastschrift
Das System MUSS (SHALL) ein wiederkehrendes Mandat nach 36 Monaten ohne Lastschrift auf `expired` setzen. Maßgeblich ist das Datum der letzten Lastschrift, nicht das Unterschriftsdatum. Ein bereits genutztes Mandat ohne bekanntes Datum der letzten Lastschrift zählt ab dem Import. Ein nie genutztes Mandat zählt ab dem Unterschriftsdatum. Der Ablauf ersetzt das Szenario „Ablauf“ aus der Anforderung zur Vorbereitung des Einzugs.

#### Scenario: Alte Unterschrift, aktuelle Lastschrift
- **WHEN** ein Mandat am 01.02.2019 unterschrieben und am 01.06.2026 zuletzt eingezogen wurde
- **THEN** bleibt es `active`

#### Scenario: Letzte Lastschrift zu lange her
- **WHEN** ein Mandat zuletzt am 01.05.2022 eingezogen wurde
- **THEN** setzt der nächtliche Job es auf `expired`, auch wenn die Unterschrift neuer ist

#### Scenario: Übernommen ohne Datum der letzten Lastschrift
- **WHEN** ein Mandat als Folgelastschrift importiert wird, die Datei aber kein Datum der letzten Lastschrift enthält
- **THEN** zählt es 36 Monate ab dem Import, der Probelauf nennt das, und das erste Einziehen durch OpenVerein setzt das echte Datum

#### Scenario: Datum nachtragen
- **WHEN** ein übernommenes Mandat ohne Datum der letzten Lastschrift ein Datum erhält, das nicht vor der Unterschrift und nicht in der Zukunft liegt
- **THEN** wird es als übernommene Historie gespeichert und bleibt beim Freigeben eines Einzugslaufs erhalten

#### Scenario: Abgelaufenes Mandat nachtragen
- **WHEN** ein abgelaufenes Mandat ein Datum der letzten Lastschrift innerhalb von 36 Monaten erhält
- **THEN** wird es wieder `active`

#### Scenario: Nie genutztes Mandat
- **WHEN** ein Mandat nie eingezogen wurde und 36 Monate nach der Unterschrift vergangen sind
- **THEN** setzt der nächtliche Job es auf `expired`

#### Scenario: Mehrere zurückholbare Mandate einer Person
- **WHEN** die einmalige Rückholung mehrere abgelaufene Mandate derselben Person findet, die alle innerhalb von 36 Monaten benutzt wurden
- **THEN** wird nur das zuletzt benutzte wieder `active`, die übrigen bleiben `expired`, und der Protokolleintrag hält fest, dass eine Auswahl nötig war

#### Scenario: Person hat schon ein aktives Mandat
- **WHEN** die Rückholung ein zurückholbares Mandat einer Person findet, die bereits ein aktives Mandat hat
- **THEN** bleibt alles, wie es ist
