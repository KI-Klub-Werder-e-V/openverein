## ADDED Requirements

### Requirement: Stimmberechtigte beim Abschluss festschreiben
Das System MUSS (SHALL) beim Abschließen einer Versammlung die Zahl der Stimmberechtigten festschreiben, die im Protokoll als „von Y Mitgliedern“ steht. Nach dem Abschluss MUSS (MUST) das Protokoll diese Zahl unabhängig von späteren Änderungen an Mitgliedern oder Gruppenzeiträumen ausgeben.

#### Scenario: Mitglied nach dem Abschluss hinzugefügt
- **WHEN** eine Versammlung mit Y = 1 abgeschlossen ist und danach ein weiteres Mitglied angelegt wird, das am Versammlungstag bereits Mitglied wäre
- **THEN** zeigen Detailansicht und Protokoll weiterhin Y = 1

#### Scenario: Ältere abgeschlossene Versammlung
- **WHEN** eine Versammlung vor der Einführung dieser Festschreibung abgeschlossen wurde
- **THEN** wird Y weiterhin aus den aktuellen Mitgliedsdaten ermittelt, und die Versammlung wird nicht rückwirkend verändert
