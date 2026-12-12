## ADDED Requirements

### Requirement: Familienrabatt je Zeitraum
Das System MUSS (SHALL) den Familienrabatt eines Haushalts (Prozent, Höchstbetrag, Kinder frei) für jeden Abrechnungszeitraum eines Beitragslaufs getrennt auf die Hauptbeiträge dieses Zeitraums berechnen; Positionen, in die eine Pause oder ein Preiswechsel einen Abrechnungszeitraum teilt, MÜSSEN (SHALL) dabei zu diesem Zeitraum zählen, und die Rabatte über den Lauf summieren; ein Lauf über mehrere Zeiträume DARF den Höchstbetrag NICHT (SHALL NOT) nur einmal anwenden.

#### Scenario: Höchstbetrag über drei Monate
- **WHEN** ein Haushalt mit drei Mitgliedern zu je 30 € im Monat und einem Familienhöchstbetrag von 60 € für Januar bis März abgerechnet wird
- **THEN** beträgt der Familienrabatt 90 € und die Haushaltsrechnung 180 €

#### Scenario: Pause teilt den Jahreszeitraum
- **WHEN** ein Haushalt zwei Jahresbeiträge zu je 120 € hat, einer davon von April bis Juni pausiert (Positionen 30 € und 60 €), und der Familienhöchstbetrag 150 € im Jahr beträgt
- **THEN** beträgt die Haushaltsrechnung 150 €

### Requirement: Zeiträume ohne Rechnung bleiben offen
Das System MUSS (SHALL) beim Ausstellen eines Beitragslaufs Abrechnungen nur für Positionen anlegen, die auf eine Rechnung kommen; ergibt sich für ein Mitglied oder einen Haushalt keine Rechnung (Summe 0 € bzw. nach Familienrabatt nicht über 0 €), DARF das System für dessen Zeiträume KEINE (SHALL NOT) Abrechnung anlegen.

#### Scenario: Individueller Betrag 0 €
- **WHEN** ein Lauf für ein Mitglied mit individuellem Betrag 0 € ausgestellt wird und der Betrag danach auf 10 € geändert wird
- **THEN** ist die Änderung erlaubt und der nächste Lauf rechnet den Zeitraum mit 10 € ab

### Requirement: Summen der Beitragsläufe
Das System MUSS (SHALL) die Summen einer Vorschau (Mitglieder, Positionen, Betrag, Nachholpositionen, Warnungen) mit dem Lauf speichern und sie in der Liste der Läufe anzeigen, ohne die ganze Vorschau zu laden; für Läufe ohne gespeicherte Summen und für gruppenbeschränkte Zugänge MUSS (SHALL) es die Summen aus der Vorschau berechnen. Die Haushaltsregeln einer Vorschau MUSS (SHALL) es mit einer Abfrage laden.

#### Scenario: Liste der Läufe
- **WHEN** eine Kassenwart:in für den ganzen Verein die Liste der Beitragsläufe öffnet
- **THEN** zeigt jeder Lauf die mit ihm gespeicherten Summen

#### Scenario: Älterer Lauf
- **WHEN** ein Lauf ohne gespeicherte Summen in der Liste erscheint
- **THEN** zeigt die Liste die aus seiner Vorschau berechneten Summen
