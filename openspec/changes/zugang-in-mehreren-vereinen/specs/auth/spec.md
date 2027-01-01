## ADDED Requirements

### Requirement: Dieselbe E-Mail-Adresse in mehreren Vereinen
Das System MUSS (SHALL) erlauben, dass dieselbe E-Mail-Adresse in mehreren Vereinen einer Installation ein Zugang ist, und MUSS eine zweite Verwendung innerhalb eines Vereins ablehnen. Jeder Zugang MUSS eigenständig sein: eigenes Passwort, eigener zweiter Faktor, eigene Sitzungen, eigene Zählung von Fehlversuchen und eigene Sperre. Bei eingeschaltetem Managed Hosting MÜSSEN Anmeldung, zweiter Faktor, Passkey, Passwort-Reset und Einladung nur für den Verein gelten, unter dessen Hostnamen die Anfrage ankommt. Unter einem Hostnamen ohne Verein MÜSSEN sie antworten wie bei falschem Passwort, unbekannter Adresse oder ungültigem Link. Das System DARF NICHT zu erkennen geben, dass eine Adresse in einem anderen Verein vorkommt.

#### Scenario: Zwei Vereine, zwei Passwörter
- **WHEN** eine Person mit derselben Adresse in Verein A und Verein B einen Zugang hat und unter dem Hostnamen von B das Passwort aus A eingibt
- **THEN** schlägt die Anmeldung fehl wie bei jedem falschen Passwort, und mit dem Passwort aus B ist sie in Verein B angemeldet

#### Scenario: Angriff auf einen der Zugänge
- **WHEN** jemand den Zugang in Verein A durch falsche Passwörter sperrt
- **THEN** kann sich dieselbe Person in Verein B weiter anmelden

#### Scenario: Link unter dem falschen Hostnamen
- **WHEN** ein Reset- oder Einladungslink von Verein A unter dem Hostnamen von Verein B eingelöst wird
- **THEN** wird er abgelehnt und bleibt unter dem Hostnamen von Verein A gültig

#### Scenario: Doppelte Adresse im selben Verein
- **WHEN** ein Admin einen Zugang mit einer Adresse anlegt, die im Verein schon einen Zugang hat
- **THEN** antwortet die API mit 409

### Requirement: Sitzungen gelten nur im eigenen Verein
Bei eingeschaltetem Managed Hosting MUSS (SHALL) das System ein Sitzungscookie der Verwaltung nur unter dem Hostnamen des Vereins annehmen, zu dem der Zugang gehört.

#### Scenario: Cookie unter fremdem Hostnamen
- **WHEN** eine Anfrage unter dem Hostnamen von Verein B das Sitzungscookie eines Zugangs von Verein A mitschickt
- **THEN** gilt sie als nicht angemeldet (401), und die Sitzung in Verein A bleibt bestehen
