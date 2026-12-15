## ADDED Requirements

### Requirement: Haushalte aus geteilten Bankverbindungen vorschlagen
Das System MUSS (SHALL) Mitglieder, deren aktive SEPA-Mandate dieselbe IBAN tragen und die in keinem Haushalt sind, als möglichen gemeinsamen Haushalt vorschlagen, je IBAN als eine Gruppe und nicht als Paare. Es DARF die Zuordnung NICHT selbst vornehmen; ein Konto können sich auch Personen teilen, die keine Familie sind.

#### Scenario: Familie mit drei Mandaten auf ein Konto
- **WHEN** drei Mitglieder ohne Haushalt aktive Mandate mit derselben IBAN haben
- **THEN** erscheint ein Vorschlag mit allen dreien, und erst auf Bestätigung entsteht ein Haushalt

#### Scenario: Mitglied schon im Haushalt
- **WHEN** eines der Mitglieder mit geteilter IBAN bereits zu einem Haushalt gehört
- **THEN** bleibt es im Vorschlag unerwähnt, und die Gruppe erscheint nur, wenn mindestens zwei Mitglieder ohne Haushalt übrig bleiben

### Requirement: Vorschlag nachvollziehbar, ohne die IBAN preiszugeben
Zu jeder Gruppe MUSS (SHALL) das System den Kontoinhaber und die letzten vier Stellen der IBAN nennen, damit nachvollziehbar ist, worauf der Vorschlag beruht. Die vollständige IBAN DARF dabei NICHT erscheinen.

#### Scenario: Begründung in der Liste
- **WHEN** ein Vorschlag angezeigt wird
- **THEN** stehen Kontoinhaber und die letzten vier Stellen dabei, die vollständige IBAN nicht

### Requirement: Abgelehnte Vorschläge bleiben abgelehnt
Ein abgelehnter Vorschlag MUSS (SHALL) sich merken lassen und DARF danach NICHT wieder erscheinen, solange dieselben Mitglieder betroffen sind.

#### Scenario: Abgelehnter Vorschlag
- **WHEN** die Geschäftsstelle einen Vorschlag mit „Nicht zusammen“ ablehnt
- **THEN** verschwindet er und kommt auch beim nächsten Aufruf nicht wieder

#### Scenario: Weiteres Mitglied auf demselben Konto
- **WHEN** nach einer Ablehnung ein weiteres Mitglied ein Mandat auf dasselbe Konto bekommt
- **THEN** ist das eine andere Gruppe und wird erneut vorgeschlagen

### Requirement: Vorschläge nur mit Einblick in die IBAN
Rollen, denen das Feld IBAN verborgen ist, MUSS (SHALL) das System die Suche verweigern, weil schon die Treffer verraten würden, wer von welchem Konto zahlt.

#### Scenario: Rolle ohne Einblick in die IBAN
- **WHEN** eine Rolle ohne Sicht auf das Feld IBAN die Vorschläge abruft
- **THEN** lehnt das System mit 403 ab und nennt den Grund
