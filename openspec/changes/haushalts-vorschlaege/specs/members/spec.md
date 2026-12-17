## ADDED Requirements

### Requirement: Haushalte aus geteilten Bankverbindungen vorschlagen
Das System MUSS (SHALL) Mitglieder, deren aktive SEPA-Mandate dieselbe IBAN tragen und die in keinem Haushalt sind, als möglichen gemeinsamen Haushalt vorschlagen, je IBAN als eine Gruppe und nicht als Paare. Es DARF die Zuordnung NICHT selbst vornehmen; ein Konto können sich auch Personen teilen, die keine Familie sind.

#### Scenario: Familie mit drei Mandaten auf ein Konto
- **WHEN** drei Mitglieder ohne Haushalt aktive Mandate mit derselben IBAN haben
- **THEN** erscheint ein Vorschlag mit allen dreien, und erst auf Bestätigung entsteht ein Haushalt

### Requirement: Bestehende Haushalte statt eines zweiten daneben
Lautet auf das Konto bereits ein Haushalt, MUSS (SHALL) das System die Mitglieder ohne Haushalt zum Nachtragen in diesen Haushalt vorschlagen und DARF keinen zweiten Haushalt daneben anbieten. Führen die Mitglieder eines Kontos in zwei verschiedene Haushalte, DARF das System NICHT vorschlagen, wohin die Übrigen gehören.

#### Scenario: Geschwisterkind kommt später dazu
- **WHEN** auf ein Konto bereits ein Haushalt lautet und ein weiteres Mitglied ein Mandat auf dasselbe Konto bekommt
- **THEN** schlägt das System vor, dieses Mitglied dem bestehenden Haushalt hinzuzufügen, und nennt den Haushalt als Begründung

#### Scenario: Alle schon im selben Haushalt
- **WHEN** jedes Mitglied des Kontos bereits zu demselben Haushalt gehört
- **THEN** erscheint kein Vorschlag

#### Scenario: Zwei Haushalte auf einem Konto
- **WHEN** die Mitglieder eines Kontos zu zwei verschiedenen Haushalten gehören
- **THEN** erscheint kein Vorschlag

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
Das System MUSS (SHALL) für die Vorschläge dieselben Rechte verlangen wie für die IBAN in Listen: SEPA-Leserecht für den ganzen Verein, eine Rollenzuweisung, die das Feld IBAN nicht sperrt, und einen eingerichteten zweiten Faktor. Die Prüfung MUSS je Rollenzuweisung erfolgen; eine auf Gruppen beschränkte Zuweisung DARF die Sperre einer vereinsweiten NICHT aufheben. Wer die Vorschläge nicht sehen darf, DARF sie auch nicht ablehnen können.

#### Scenario: Rolle ohne Einblick in die IBAN
- **WHEN** eine Rolle ohne Sicht auf das Feld IBAN die Vorschläge abruft
- **THEN** lehnt das System mit 403 ab und nennt den Grund

#### Scenario: Rolle ohne SEPA-Recht
- **WHEN** eine Rolle ohne Leserecht auf SEPA die Vorschläge abruft
- **THEN** lehnt das System ab, denn die Treffer sind Bankdaten

#### Scenario: Sperre nur in einer von zwei Rollen
- **WHEN** jemand vereinsweit mit gesperrter IBAN und daneben für eine Gruppe ohne Sperre eingetragen ist
- **THEN** lehnt das System ab, weil die Vorschläge für den ganzen Verein gelten
