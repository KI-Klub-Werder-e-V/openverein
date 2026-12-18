## MODIFIED Requirements

### Requirement: Signierte Webhooks aus einer Outbox
Das System MUSS (SHALL) für jede im Audit-Protokoll erfasste Änderung eines abonnierten Themas in derselben Transaktion eine Webhook-Zustellung einreihen, sie mit HMAC-Signatur senden und fehlgeschlagene Zustellungen mit Backoff wiederholen. Scheitert eine Zustellung, MUSS (SHALL) das System auch die übrigen eingereihten Zustellungen desselben Webhooks frühestens zum selben Backoff-Zeitpunkt senden.

#### Scenario: Empfänger nicht erreichbar
- **WHEN** der Empfänger auf eine member.created-Zustellung mit 500 antwortet
- **THEN** bleibt die Zustellung mit gezähltem Versuch in der Warteschlange, und der nächste Versuch nach dem Backoff ist signiert und wird bei 2xx als zugestellt markiert

#### Scenario: Fehlschlag bremst die ganze Warteschlange des Empfängers
- **WHEN** eine Zustellung an einen Webhook scheitert, während weitere Zustellungen an denselben Webhook eingereiht sind
- **THEN** werden die übrigen Zustellungen in diesem Durchlauf nicht versucht und frühestens zum selben Backoff-Zeitpunkt erneut gesendet
