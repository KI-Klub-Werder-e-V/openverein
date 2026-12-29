## ADDED Requirements

### Requirement: Freie Serienbriefe aus dem Nachrichteneditor
Das System MUSS (SHALL) für die Mitgliederauswahl unabhängig von einer E-Mail-Adresse personalisierte PDF-Briefe mit Vorschau und Download anbieten und dabei Gruppen- und Feldrechte prüfen.

#### Scenario: Einzelbrief ohne E-Mail
- **WHEN** die Geschäftsstelle ein Mitglied mit vollständiger Postanschrift ohne E-Mail auswählt
- **THEN** zeigt die PDF-Vorschau den Vereinsbriefkopf mit vorhandenem Logo, Anschrift im Fensterfeld, Ort und Datum sowie personalisierten Betreff und Nachrichtentext
- **AND** der Einzelbrief lässt sich ohne E-Mail-Versand herunterladen

#### Scenario: Stapel und Ausschlüsse
- **WHEN** mehrere Mitglieder ausgewählt sind und eine Anschrift fehlt
- **THEN** nennt die Oberfläche den Ausschlussgrund und bietet alle druckbaren Briefe als gemeinsame PDF-Datei ohne eingefügte Leerseiten an

#### Scenario: Geschützte Adressen
- **WHEN** die Berechtigung für eine ausgewählte Anschrift fehlt
- **THEN** gibt die API diese Anschrift auch bei direkter Anforderung eines PDFs nicht aus

### Requirement: Ergänzende Briefe beim E-Mail-Versand
Die Kommunikation MUSS (SHALL) vor dem Versand auf Mitglieder ohne E-Mail-Adresse und Hindernisse beim Briefversand hinweisen und nach dem Senden automatisch die druckbaren Briefe für diese Mitglieder als PDF bereitstellen.

#### Scenario: Vier Mitglieder ohne E-Mail
- **WHEN** eine Gruppe mit E-Mail-Empfängern und vier Mitgliedern ohne E-Mail mit vollständiger Anschrift angeschrieben wird
- **THEN** kündigt die Oberfläche vier Briefe an und erstellt nach dem Senden aus demselben Entwurf ein PDF nur für diese vier Mitglieder

#### Scenario: Keine Ersatzzustellung für andere Ausschlüsse
- **WHEN** Adressen gesperrt oder doppelt vorhanden sind, die Mitgliedschaft beendet ist oder die Postanschrift fehlt oder keine Post gewünscht ist
- **THEN** entsteht für diese Fälle kein automatischer Brief

#### Scenario: PDF-Fehler
- **WHEN** die PDF-Erstellung nach dem E-Mail-Versand fehlschlägt
- **THEN** kann die Geschäftsstelle die PDF-Erstellung ohne erneuten Versand wiederholen

#### Scenario: Ausgeblendete Briefe erneut öffnen
- **WHEN** eine berechtigte Person den Hinweis ausblendet und die gesendete Nachricht nach einem Neuladen öffnet
- **THEN** kann sie die Briefe für die beim Versand festgehaltenen Mitglieder mit aktuellen Anschriften erneut ansehen und herunterladen, ohne eine E-Mail zu senden
- **AND** später hinzugekommene Mitglieder erhalten keinen Brief

#### Scenario: Frühere Nachricht ohne gespeicherte Briefauswahl
- **WHEN** eine frühere freie Nachricht mit Empfängerfilter geöffnet wird
- **THEN** kann die Geschäftsstelle die ermittelbaren Briefe als gekennzeichnete Rekonstruktion prüfen und herunterladen
