## ADDED Requirements

### Requirement: PayPal-Zahlung für Rechnungen im Lastschrifteinzug
Das System DARF Geld von PayPal NICHT (SHALL NOT) einer Rechnung zuordnen, die in einem laufenden Lastschrifteinzug steckt, auch wenn das Mitglied per Lastschrift zahlt. Es MUSS (SHALL) die Zahlung dann ohne Zuordnung als bezahlt markieren und als zu erstatten protokollieren.

#### Scenario: Geld während des Einzugs
- **WHEN** PayPal Geld für eine Rechnung bestätigt, die in einem laufenden Lastschrifteinzug steckt
- **THEN** bleibt die Rechnung ohne PayPal-Zahlung, und das Protokoll vermerkt die Zahlung als zu erstatten mit dem Grund „im Einzug“

### Requirement: PayPal-Rückbuchungen
Das System MUSS (SHALL) die signierten Webhook-Ereignisse `PAYMENT.CAPTURE.REFUNDED` und `PAYMENT.CAPTURE.REVERSED` verarbeiten. Eine voll erstattete oder zurückgebuchte Zahlung des eigenen Vereins MUSS (SHALL) zurückgenommen werden wie eine Rücknahme durch die Kasse, mit Protokolleintrag in derselben Transaktion; die Rechnung ist danach wieder offen und mahnbar. Dasselbe Ereignis DARF NICHT (SHALL NOT) mehrfach wirken. Eine Teilerstattung MUSS (SHALL) die Zahlung stehen lassen und protokolliert werden.

#### Scenario: Erstattung bei PayPal
- **WHEN** der Verein eine PayPal-Zahlung bei PayPal voll erstattet und PayPal das Ereignis zweimal meldet
- **THEN** ist die Zahlung genau einmal zurückgenommen, die Rechnung wieder offen und die Buchung storniert

#### Scenario: Rückbuchung durch das Mitglied
- **WHEN** PayPal eine Rückbuchung (Chargeback) einer gebuchten Zahlung meldet
- **THEN** ist die Zahlung zurückgenommen und die Rechnung wieder offen

#### Scenario: Teilerstattung
- **WHEN** der Verein nur einen Teil einer PayPal-Zahlung erstattet
- **THEN** bleibt die Zahlung bestehen, und das Protokoll vermerkt die Teilerstattung

#### Scenario: Ereignis bei einem anderen Verein
- **WHEN** ein Webhook-Ereignis mit der Zahlungs-ID eines Vereins bei einem anderen Verein eintrifft
- **THEN** bucht das System dort nichts

### Requirement: PayPal-Zugang mit laufenden Zahlungen
Das System DARF die Client-ID des PayPal-Zugangs NICHT (SHALL NOT) löschen, solange ein Capture begonnen und nicht abgeschlossen ist; es MUSS (SHALL) mit 409 und einem Hinweis ablehnen. Jede PayPal-Zahlung MUSS (SHALL) sich die App (Umgebung und Client-ID) merken, mit der ihre Order angelegt wurde. Passt diese nicht mehr zum Zugang, MUSS (SHALL) das System den Anspruch der Zahlung freigeben, statt sie erneut zu versuchen.

#### Scenario: Zugang löschen bei ungeklärter Zahlung
- **WHEN** eine Admin-Person die Client-ID löscht, während eine PayPal-Zahlung noch geklärt wird
- **THEN** lehnt das System mit 409 ab; ausschalten kann sie PayPal trotzdem

#### Scenario: Wechsel von Sandbox zu Live
- **WHEN** der Verein die PayPal-App wechselt, während eine Zahlung der alten App ungeklärt ist
- **THEN** gibt der Nachcheck deren Anspruch frei, und das Mitglied kann die Rechnung mit der neuen App bezahlen
