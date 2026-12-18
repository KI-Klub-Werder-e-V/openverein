## ADDED Requirements

### Requirement: Automatische Anmeldung über den Link nur im anfordernden Browser
Die Anmeldeseite des Portals DARF den Code aus dem Link in der Code-E-Mail NUR (SHALL) dann ohne Klick absenden, wenn der Verein „Anmeldung direkt über den Link“ eingeschaltet hat und in diesem Browser zuvor ein Code für die Adresse des Links angefordert wurde. Ein Kennzeichen im Link allein DARF NICHT (SHALL NOT) zur Anmeldung führen. In allen anderen Fällen MUSS (SHALL) die Seite Adresse und Code eintragen und auf einen Klick auf „Anmelden“ warten. Ob der Verein die Einstellung eingeschaltet hat, MUSS (SHALL) die Seite ohne Anmeldung beim Server erfragen können.

#### Scenario: Fremder Link
- **WHEN** jemand einem Mitglied den Link zu seinem eigenen Code schickt und das Mitglied ihn öffnet
- **THEN** ist der Code eingetragen, aber niemand ist angemeldet, bis das Mitglied auf „Anmelden“ klickt

#### Scenario: Eigener Link
- **WHEN** der Verein die Einstellung eingeschaltet hat und ein Mitglied den Link in dem Browser öffnet, in dem es den Code angefordert hat
- **THEN** ist das Mitglied ohne weitere Eingabe angemeldet

#### Scenario: Einstellung aus
- **WHEN** der Verein die Einstellung nicht eingeschaltet hat und ein Mitglied den Link im anfordernden Browser öffnet
- **THEN** ist der Code eingetragen, und die Anmeldung erfolgt erst nach einem Klick auf „Anmelden“
