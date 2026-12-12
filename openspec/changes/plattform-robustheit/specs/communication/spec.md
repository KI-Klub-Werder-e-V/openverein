## MODIFIED Requirements

### Requirement: Gedrosselte Warteschlange und Zustellprotokoll
Das System MUSS (SHALL) E-Mails mit einer konfigurierbaren Rate (Nachrichten pro Minute) in eine Warteschlange stellen und je Empfänger:in eine Zustellzeile mit Status `queued`, `accepted`, `bounced`, `failed` oder `printed` und Fehlertext führen; jede gesendete E-Mail MUSS in der Profil-Zeitleiste der Empfänger:in erscheinen. Eine Zustellung, die auch beim letzten Versuch scheitert, MUSS (SHALL) den Status `failed` erhalten, auch wenn der Fehler vor dem SMTP-Aufruf auftritt.

#### Scenario: Drosselung
- **WHEN** 600 E-Mails bei einem Limit von 100 pro Minute in die Warteschlange gestellt werden
- **THEN** dauert der Versand mindestens 6 Minuten und der Zustellstatus jeder Empfänger:in wird erfasst

#### Scenario: Fehler vor dem Versand nach dem letzten Versuch
- **WHEN** eine Zustellung auch beim dritten Versuch scheitert, bevor die E-Mail an den SMTP-Server geht (etwa weil der Anhang nicht erzeugt werden kann)
- **THEN** steht die Zustellung auf `failed` mit Fehlertext und wird nicht mehr wiederholt, und die Nachricht gilt als abgeschlossen
