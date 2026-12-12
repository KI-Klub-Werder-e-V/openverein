## MODIFIED Requirements

### Requirement: Ein Befehl für Sicherung und Wiederherstellung
Das System MUSS (SHALL) `ovctl backup` und `ovctl restore` bereitstellen, wobei die Wiederherstellung die Prüfsummen des Backups prüft, zuerst den aktuellen Stand sichert und Löschungen nach dem Backup beibehält. Eine Sicherung MUSS (SHALL) erst dann als Sicherung gelten (für das Aufräumen alter Sicherungen, `ovctl doctor` und das Zurückrollen eines Updates), wenn Datenbank, Dateien und Prüfsummen vollständig geschrieben sind; eine abgebrochene Sicherung DARF NICHT (SHALL NOT) liegen bleiben. Der Sicherungsordner DARF Leerzeichen im Pfad enthalten (SHALL).

#### Scenario: Älteres Backup wiederherstellen
- **WHEN** eine Betreiber:in ein Backup wiederherstellt, das vor dem Anlegen eines Mitglieds erstellt wurde
- **THEN** ist das Mitglied verschwunden, das Löschprotokoll enthält weiterhin die neueren Einträge, und der Server beantwortet seinen Health-Check

#### Scenario: Sicherung scheitert
- **WHEN** während `ovctl backup` der Datenbank-Dump fehlschlägt
- **THEN** bricht `ovctl` mit einem Fehler ab, hinterlässt keinen Sicherungsordner und löscht keine vorhandene vollständige Sicherung

#### Scenario: Unfertige Sicherung im Ordner
- **WHEN** im Sicherungsordner ein unfertiger Ordner `openverein-<Zeitstempel>.partial` liegt
- **THEN** nennt `ovctl doctor` die neueste vollständige Sicherung als letzte Sicherung

#### Scenario: Sicherungsordner mit Leerzeichen
- **WHEN** `BACKUP_DIR` auf einen Pfad mit Leerzeichen zeigt und mehr Sicherungen vorhanden sind, als `BACKUP_KEEP` erlaubt
- **THEN** entfernt `ovctl backup` genau die ältesten vollständigen Sicherungen und nichts außerhalb des Sicherungsordners
