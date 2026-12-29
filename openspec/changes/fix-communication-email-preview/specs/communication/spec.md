## ADDED Requirements

### Requirement: Zeilen und Vorschau im E-Mail-Editor
Die Kommunikation SHALL einzelne Umbrüche und bewusst leere Zeilen bei der Vorschau und Zustellung erhalten und die Vorschau an die Fensterhöhe anpassen.

#### Scenario: Mehrzeilige Nachricht
- **WHEN** Du Zeilen mit Enter oder Umschalt+Enter trennst und Leerzeilen zwischen Textblöcken lässt
- **THEN** Vorschau und Mail zeigen die eingegebenen Zeilenabstände mit eingesetzten Platzhaltern und erhalten Hervorhebungen, Links und Listen

#### Scenario: Lange Nachricht
- **WHEN** die Nachricht die verfügbare Vorschauhöhe überschreitet
- **THEN** kannst Du innerhalb der Vorschau scrollen und erreichst die Aktionen auch auf kleinen Bildschirmen

#### Scenario: Textfeld wächst und schrumpft
- **WHEN** Du das Textfeld durch Eingaben vergrößerst oder den Text kürzt
- **THEN** folgt die Vorschau der Höhenänderung zwischen ihrer Grundhöhe und der fensterabhängigen Obergrenze
