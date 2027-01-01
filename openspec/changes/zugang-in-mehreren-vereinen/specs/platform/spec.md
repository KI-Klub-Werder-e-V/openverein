## MODIFIED Requirements

### Requirement: Managed Hosting
Bei eingeschaltetem Managed Hosting MUSS (SHALL) das System Vereine nur über die Betreiber-API anlegen, jeden Verein unter seinem eigenen Hostnamen erreichbar machen und die Daten, Anmeldungen und Portalcodes jedes Vereins innerhalb dieses Vereins halten. Die Betreiber-API MUSS als ersten Admin auch eine E-Mail-Adresse annehmen, die in einem anderen Verein schon einen Zugang hat.

#### Scenario: Portal nach Hostname
- **WHEN** ein Mitglied von Verein B unter dem Hostnamen von Verein A einen Portalcode anfordert
- **THEN** wird in Verein A kein Code ausgestellt

#### Scenario: Zugang unter der Adresse eines anderen Vereins
- **WHEN** die Admin von Verein A sich unter dem Hostnamen von Verein B anmeldet
- **THEN** schlägt die Anmeldung fehl

#### Scenario: Zweiter Verein mit derselben Admin-Adresse
- **WHEN** die Betreiber:in einen zweiten Verein mit der Admin-Adresse des ersten anlegt
- **THEN** entsteht ein eigener Zugang mit eigener Einladung, und der Zugang im ersten Verein bleibt unverändert
