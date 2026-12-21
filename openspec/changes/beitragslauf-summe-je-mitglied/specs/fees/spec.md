## ADDED Requirements

### Requirement: Summe je Mitglied in der Beitragslaufvorschau
Die Vorschau eines Beitragslaufs MUSS (SHALL) die Positionen eines Mitglieds als Gruppe zeigen. Hat ein Mitglied mehr als eine Position, folgt eine Summenzeile mit Namen, Anzahl der Positionen und der Summe der nicht abgewählten Positionen.

#### Scenario: Zwei Zeiträume eines Mitglieds
- **WHEN** ein Mitglied im Lauf bis zum Stichtag zwei Beitragszeiträume hat
- **THEN** zeigt die Vorschau beide Positionen zusammen und darunter „Summe <Name> (2 Positionen)“ mit dem Gesamtbetrag

#### Scenario: Position abgewählt
- **WHEN** eine der Positionen abgewählt wird
- **THEN** zählt die Summenzeile nur die verbleibenden Positionen, in Anzahl und Betrag
