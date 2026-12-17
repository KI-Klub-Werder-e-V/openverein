## MODIFIED Requirements

### Requirement: Mobile Builds über Capacitor
Das System MUSS (SHALL) Android- und iOS-Apps erzeugen, die mit Capacitor die Web-App vom Server des Vereins laden, ohne getrennten nativen Codepfad für Funktionen; die App MUSS dieselben API-, Authentifizierungs- und Berechtigungsregeln wie die Web-App verwenden und DARF den Server nur über https öffnen.

#### Scenario: Derselbe Build
- **WHEN** ein Verein seinen Server aktualisiert
- **THEN** zeigt die App beim nächsten Laden dieselbe Web-Version, ohne Store-Update

#### Scenario: App eines Vereins
- **WHEN** die App mit `OPENVEREIN_URL` gebaut wurde
- **THEN** öffnet sie diesen Server und bietet keine Auswahl an

## ADDED Requirements

### Requirement: Vereinsauswahl in der App
Eine ohne `OPENVEREIN_URL` gebaute App MUSS (SHALL) beim ersten Start nach der Adresse des Vereins fragen, nur eine Adresse annehmen, unter der OpenVerein antwortet, und sie sich merken. Eine Seite aus dem Netz DARF die App NICHT auf einen anderen Server umstellen.

#### Scenario: Verein wählen
- **WHEN** jemand die Adresse seines Vereins eingibt und „Zum Mitgliederportal“ wählt
- **THEN** öffnet die App das Portal dieses Vereins, auch nach einem Neustart

#### Scenario: Falsche Adresse
- **WHEN** unter der Adresse kein OpenVerein läuft oder niemand antwortet
- **THEN** nennt die App den Grund und merkt sich nichts

#### Scenario: Verein wechseln
- **WHEN** jemand auf der Anmeldeseite „Anderen Verein wählen“ antippt
- **THEN** vergisst die App die Adresse und fragt neu

#### Scenario: Server nicht erreichbar
- **WHEN** der Server des Vereins beim Start nicht antwortet
- **THEN** bietet die App einen neuen Versuch und die Wahl eines anderen Vereins an
