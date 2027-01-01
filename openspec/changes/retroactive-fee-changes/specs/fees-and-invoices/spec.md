## ADDED Requirements

### Requirement: Rückwirkender Beitragswechsel
Das System MUSS (SHALL) einen ausdrücklichen Wechsel von Haupt-, Zusatz- und Haushaltsbeiträgen auch zu vergangenen Stichtagen erlauben, wenn die neue Zuordnung gültig ist und weder abgerechnete noch geplante Beiträge beeinträchtigt werden.

#### Scenario: Offener Zeitraum
- **WHEN** ein Mitglied zum vergangenen 1. Januar in einen gültigen beitragsfreien oder altersgestaffelten Tarif wechselt
- **THEN** endet der bisherige Beitrag am 31. Dezember und der Beitragslauf berücksichtigt jeden Zeitraum nur einmal

#### Scenario: Haushalt
- **WHEN** ein Haushalt rückwirkend einen gültigen Familientarif wählt
- **THEN** prüfen Vorschau und Speicherung dieselben Mitglieder, Preise, Abrechnungen und Periodengrenzen und lassen Zusatzbeiträge bestehen

#### Scenario: Abrechnung geschützt
- **WHEN** der Wechsel eine nicht stornierte Abrechnung abschneiden würde
- **THEN** bleibt die Historie unverändert und die Oberfläche zeigt die Abrechnungsgrenze an
