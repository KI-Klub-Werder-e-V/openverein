## ADDED Requirements

### Requirement: PayPal-Zahlung für Rechnungen im Lastschrifteinzug
Das System DARF Geld von PayPal NICHT (SHALL NOT) einer Rechnung zuordnen, die in einem laufenden Lastschrifteinzug steckt, auch wenn das Mitglied per Lastschrift zahlt. Es MUSS (SHALL) die Zahlung dann ohne Zuordnung als bezahlt markieren und als zu erstatten protokollieren.

#### Scenario: Geld während des Einzugs
- **WHEN** PayPal Geld für eine Rechnung bestätigt, die in einem laufenden Lastschrifteinzug steckt
- **THEN** bleibt die Rechnung ohne PayPal-Zahlung, und das Protokoll vermerkt die Zahlung als zu erstatten mit dem Grund „im Einzug“

### Requirement: PayPal-Rückbuchungen
Das System MUSS (SHALL) die signierten Webhook-Ereignisse `PAYMENT.CAPTURE.REFUNDED` und `PAYMENT.CAPTURE.REVERSED` verarbeiten. Eine voll erstattete oder zurückgebuchte Zahlung des eigenen Vereins MUSS (SHALL) zurückgenommen werden wie eine Rücknahme durch die Kasse, mit Protokolleintrag in derselben Transaktion; die Rechnung ist danach wieder offen und mahnbar. Dasselbe Ereignis DARF NICHT (SHALL NOT) mehrfach wirken. Eine Teilerstattung MUSS (SHALL) die Zahlung stehen lassen und je Erstattung (PayPal-Refund-ID) genau einmal protokolliert werden.

#### Scenario: Erstattung bei PayPal
- **WHEN** der Verein eine PayPal-Zahlung bei PayPal voll erstattet und PayPal das Ereignis zweimal meldet
- **THEN** ist die Zahlung genau einmal zurückgenommen, die Rechnung wieder offen und die Buchung storniert

#### Scenario: Rückbuchung durch das Mitglied
- **WHEN** PayPal eine Rückbuchung (Chargeback) einer gebuchten Zahlung meldet
- **THEN** ist die Zahlung zurückgenommen und die Rechnung wieder offen

#### Scenario: Teilerstattungen
- **WHEN** der Verein zweimal je einen gleich hohen Teil einer PayPal-Zahlung erstattet und PayPal die erste Erstattung doppelt meldet
- **THEN** bleibt die Zahlung bestehen, und das Protokoll vermerkt genau zwei Teilerstattungen

#### Scenario: Ereignis bei einem anderen Verein
- **WHEN** ein Webhook-Ereignis mit der Zahlungs-ID eines Vereins bei einem anderen Verein eintrifft
- **THEN** bucht das System dort nichts

### Requirement: PayPal-Zugang mit laufenden Zahlungen
Das System DARF Client-ID und Umgebung des PayPal-Zugangs NICHT (SHALL NOT) löschen oder ändern, solange ein Capture begonnen und nicht abgeschlossen ist; es MUSS (SHALL) mit 409 und einem Hinweis ablehnen. Jede PayPal-Zahlung MUSS (SHALL) sich die App (Umgebung und Client-ID) merken, mit der ihre Order angelegt wurde. Eine Order, deren Capture nicht begonnen hat und deren App nicht mehr zum Zugang passt, DARF NICHT (SHALL NOT) mehr eingezogen werden und DARF die Rechnung NICHT (SHALL NOT) für eine neue Zahlung sperren. Ein begonnener Capture DARF NICHT (SHALL NOT) wegen eines App-Wechsels freigegeben werden.

#### Scenario: Zugang löschen bei ungeklärter Zahlung
- **WHEN** eine Admin-Person die Client-ID löscht, während eine PayPal-Zahlung noch geklärt wird
- **THEN** lehnt das System mit 409 ab; ausschalten kann sie PayPal trotzdem

#### Scenario: App-Wechsel bei ungeklärter Zahlung
- **WHEN** eine Admin-Person Umgebung oder Client-ID ändert, während eine PayPal-Zahlung noch geklärt wird
- **THEN** lehnt das System mit 409 ab

#### Scenario: Wechsel von Sandbox zu Live mit offener Order
- **WHEN** der Verein die PayPal-App wechselt, während ein Mitglied eine Order der alten App angelegt, aber noch nicht abgeschlossen hat
- **THEN** wird diese Order nicht eingezogen, und das Mitglied kann die Rechnung mit der neuen App bezahlen
