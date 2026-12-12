## MODIFIED Requirements

### Requirement: Austrittsanfrage
Das System MUSS (SHALL) einem Mitglied erlauben, einen Austritt mit einem nach der Kündigungsregel berechneten vorgeschlagenen Austrittsdatum einzureichen; das Einreichen MUSS eine Aufgabe für Admins anlegen und eine Bestätigungs-E-Mail senden, und die Bestätigung durch einen Admin MUSS Kündigungs- und Austrittsdatum beim Mitglied setzen. Die Bestätigung MUSS (SHALL) dieselben Folgen haben wie eine Kündigung in der Mitgliederverwaltung: Alle Gruppenzugehörigkeiten und Beitragszuordnungen, die über das Austrittsdatum hinaus laufen, enden zum Austrittsdatum, und das System hält fest, was beendet wurde, damit das Zurücknehmen der Kündigung genau den vorherigen Stand herstellt.

#### Scenario: Austritt bestätigt
- **WHEN** ein Admin eine Austrittsanfrage aus dem Portal bestätigt
- **THEN** werden Kündigungs- und Austrittsdatum des Mitglieds gesetzt und sein Status wird `resigned`

#### Scenario: Gruppen und Beiträge enden mit dem Austritt
- **WHEN** ein Admin eine Austrittsanfrage eines Mitglieds mit laufender Gruppe und laufender Beitragszuordnung bestätigt
- **THEN** enden Gruppe und Beitragszuordnung zum Austrittsdatum

#### Scenario: Kündigung aus dem Portal zurückgenommen
- **WHEN** ein Admin eine aus dem Portal bestätigte Kündigung zurücknimmt
- **THEN** laufen Gruppe und Beitragszuordnung wieder wie vor der Kündigung
