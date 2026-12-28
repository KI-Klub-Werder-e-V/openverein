## ADDED Requirements

### Requirement: Das Portal-Manifest trägt den Namen des Vereins

Das System MUSS (SHALL) das Manifest des Mitgliederportals mit dem Namen des Vereins ausliefern: dem Portalnamen, falls einer gesetzt ist, sonst dem Vereinsnamen. `start_url` und `scope` bleiben `/portal`. Die Hauptfarbe des Vereins MUSS als `theme_color` erscheinen, falls eine gesetzt ist.

#### Scenario: Verein mit Portalname
- **WHEN** ein Verein den Portalnamen „Mitgliederportal MTV Probe" gesetzt hat
- **THEN** nennt das Manifest ihn als `name` und als `short_name`

#### Scenario: Verein ohne Portalname
- **WHEN** kein Portalname gesetzt ist
- **THEN** steht der Vereinsname im Manifest

#### Scenario: Öffentlicher Demo-Betrieb
- **WHEN** die Instanz im Demo-Betrieb läuft
- **THEN** bleibt es bei „Mitgliederportal" und „Verein", wie bei den Anmeldeseiten

### Requirement: Der Reitertitel nennt den Verein

Das System MUSS (SHALL) im Titel des Browser-Reiters den Portalnamen nennen, und wenn keiner gesetzt ist, den Vereinsnamen.

#### Scenario: Kein Portalname gesetzt
- **WHEN** ein Zugang eine Seite öffnet und kein Portalname gesetzt ist
- **THEN** steht im Reiter „Seite · Vereinsname" statt „Seite · OpenVerein"
