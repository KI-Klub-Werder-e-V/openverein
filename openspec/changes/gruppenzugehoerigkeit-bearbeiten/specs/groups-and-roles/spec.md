## ADDED Requirements

### Requirement: Zeitraum einer Gruppenzugehörigkeit nachträglich korrigieren
Das System MUSS (SHALL) Beginn und Ende einer bestehenden Gruppenzugehörigkeit ändern lassen, sofern ein Admin mit Schreibrecht für Mitglieder den Zeitraum neu setzt. Die Prüfungen für Überlappung und Ende vor Beginn gelten auch für die Korrektur. Eine Korrektur des Beginns MUSS (SHALL) im Audit-Log mit altem und neuem Zeitraum protokolliert werden.

#### Scenario: Beginn korrigiert
- **WHEN** ein Mitglied ab 1. März in "U17" ist und der Admin den Beginn auf 1. Februar setzt
- **THEN** gilt die Zugehörigkeit ab 1. Februar und das Audit-Log enthält `member.group_changed` mit beiden Daten

#### Scenario: Ende vor Beginn abgelehnt
- **WHEN** der Admin das Ende auf einen Tag vor dem Beginn setzt
- **THEN** wird die Änderung mit einem Fehler am Feld „bis“ abgelehnt und nichts gespeichert

#### Scenario: Korrektur kollidiert mit anderer Zugehörigkeit
- **WHEN** der neue Beginn in den Zeitraum einer anderen Zugehörigkeit derselben Gruppe fällt
- **THEN** wird die Änderung mit „Das Mitglied ist in diesem Zeitraum schon in der Gruppe“ abgelehnt
