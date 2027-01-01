## MODIFIED Requirements

### Requirement: Erneute TOTP-Bestätigung (Step-up) für kritische Aktionen
Das System MUSS (SHALL) eine Bestätigung des zweiten Faktors (frischer TOTP-Code oder Passkey) innerhalb des über `STEP_UP_MINUTES` konfigurierten Fensters (Standard: 10 Minuten, erlaubt: 1 bis 1440 Minuten) verlangen, bevor ein Einzugslauf erzeugt, ein heruntergeladener Einzugslauf freigegeben, die Periodensperre verschoben, Spendenbescheinigungen ausgestellt, API-Token angelegt, Rollen geändert oder der vollständige Datenexport ausgeführt wird.

#### Scenario: Veralteter zweiter Faktor
- **WHEN** eine Kassenwart:in, deren letzte TOTP-Prüfung länger als `STEP_UP_MINUTES` (standardmäßig 10 Minuten, z. B. 25 Minuten) zurückliegt, die Periodensperre zurückverlegt
- **THEN** fragt das System vor dem Anwenden der Änderung nach einem frischen TOTP-Code

#### Scenario: Step-up per Passkey
- **WHEN** eine Benutzer:in eine kritische Aktion per Passkey bestätigt
- **THEN** gilt der zweite Faktor als frisch bestätigt und die Aktion wird ausgeführt

### Requirement: Per E-Mail versandte Einmalcodes für Mitglieder
Das System MUSS (SHALL) Mitgliedern die Anmeldung mit einem 6-stelligen, per E-Mail versandten Code erlauben, der nach `PORTAL_CODE_MINUTES` (Standard: 10 Minuten, erlaubt: 1 bis 60 Minuten) abläuft und 5 Versuche zulässt; der Link in der E-Mail MUSS den Code nur eintragen und für die Anmeldung einen Klick (POST) verlangen, damit Mail-Scanner, die Links vorab abrufen, ihn nicht verbrauchen. Mitglieder DÜRFEN zusätzlich ein Passwort oder einen Passkey festlegen.

#### Scenario: Code läuft ab
- **WHEN** ein Mitglied einen korrekten Code nach Ablauf von `PORTAL_CODE_MINUTES` (standardmäßig 10 Minuten, z. B. 11 Minuten nach dem Versand) eingibt
- **THEN** schlägt die Anmeldung fehl, und ein neuer Code kann angefordert werden

#### Scenario: Scanner-sicherer Link
- **WHEN** ein Mail-Sicherheitsscanner den Link in der Code-E-Mail abruft
- **THEN** wird der Code nicht verbraucht, und das Mitglied kann sich weiterhin anmelden

#### Scenario: Versuche begrenzt
- **WHEN** 5-mal ein falscher Code eingegeben wird
- **THEN** wird der Code ungültig

### Requirement: Sitzungen
Das System MUSS (SHALL) Sitzungen in der Datenbank halten, die aktiven Sitzungen einer Benutzer:in mit einer Aktion „Andere Sitzungen abmelden“ auflisten und Sitzungen nach Inaktivität beenden (Admin über `SESSION_IDLE_HOURS`, Standard 8 Stunden, erlaubt 1 bis 2160 Stunden bzw. 90 Tage; Portal über `PORTAL_SESSION_IDLE_DAYS`, Standard 30 Tage, erlaubt 1 bis 365 Tage); Sitzungscookies MÜSSEN `HttpOnly`, `Secure` und `SameSite=Lax` sein, mit CSRF-Schutz für zustandsändernde Anfragen.

#### Scenario: Leerlauf-Timeout für Admins
- **WHEN** eine Admin-Sitzung länger als `SESSION_IDLE_HOURS` (standardmäßig 8 Stunden) inaktiv war
- **THEN** verlangt die nächste Anfrage eine neue Anmeldung

#### Scenario: Andernorts abmelden
- **WHEN** eine Benutzer:in „Andere Sitzungen abmelden“ wählt
- **THEN** wird jede andere Sitzung dieser Benutzer:in sofort ungültig

### Requirement: Einladungen
Das System MUSS (SHALL) Admins und Mitglieder per E-Mail mit einer Einmal-Einladung einladen, mit der die eingeladene Person ihren Zugang einrichtet; Einladungen MÜSSEN nach `INVITE_DAYS` (Standard: 7 Tage, erlaubt: 1 bis 90 Tage) ablaufen (einschließlich Betreiber-Einladungen neuer Vereine) und können erneut versendet werden.

#### Scenario: Einladung eines Mitglieds
- **WHEN** ein Admin einem Mitglied eine Portal-Einladung sendet
- **THEN** erhält das Mitglied eine E-Mail und kann sich daraus mit einem Einmalcode anmelden

#### Scenario: Benutzte Einladung
- **WHEN** ein bereits benutzter Einladungslink erneut geöffnet wird
- **THEN** lehnt das System ihn ab und bietet die normale Anmeldung an

### Requirement: MFA des Identitätsanbieters als zweiter Faktor
Das System MUSS (SHALL), wenn der Betrieb es einschaltet (standardmäßig aus), eine OIDC-Anmeldung als zweiten Faktor anerkennen, deren ID-Token MFA belegt: `amr` enthält einen vom Betrieb als MFA genannten Wert (Standard `mfa`) oder `acr` einen genannten Wert. Eine Kombination anderer `amr`-Werte DARF NICHT als MFA gelten, denn `amr` nennt Methoden, keine Anzahl von Faktoren (RFC 8176). Eine solche Sitzung MUSS für die TOTP-Pflicht der Finanzrollen als abgesichert gelten, ihre letzte Bestätigung ist `auth_time` des Tokens. Für kritische Aktionen MUSS eine ältere Bestätigung durch eine neue Anmeldung beim Anbieter (`prompt=login`, `max_age=0`) erneuert werden können, die nur für dieselbe Person mit MFA-Nachweis und einer Anmeldezeit innerhalb von `OIDC_STEP_UP_FRESH_MINUTES` (Standard: 5 Minuten, erlaubt: 1 bis 60 Minuten) zählt. Ohne Nachweis MUSS TOTP wie bisher verlangt werden; Passwort-Anmeldungen ändern sich nicht. Startet der Server mit ausgeschalteter Einstellung, MUSS er alle Sitzungen löschen, die sich auf den Nachweis des Anbieters gestützt haben.

#### Scenario: Token belegt MFA
- **WHEN** die Einstellung an ist und sich eine Kassenwart:in ohne TOTP über OIDC mit `amr` = `mfa` anmeldet
- **THEN** erhält sie eine Sitzung mit Zugriff auf Finanzdaten ohne TOTP-Schritt

#### Scenario: Kein Nachweis
- **WHEN** das ID-Token keinen konfigurierten `amr`- oder `acr`-Wert trägt, etwa eine passwortlose SMS-Anmeldung mit `amr` = `otp` und `sms`
- **THEN** verlangt das System TOTP wie bisher

#### Scenario: Vertrauen beim Neustart ausgeschaltet
- **WHEN** der Server mit ausgeschalteter Einstellung startet und noch Sitzungen mit Nachweis des Anbieters bestehen, auch ungenutzte
- **THEN** löscht er sie, sodass sie auch nach einem späteren Wiedereinschalten nicht mehr gelten

#### Scenario: Step-up beim Anbieter
- **WHEN** die Anmeldezeit einer solchen Sitzung älter als `STEP_UP_MINUTES` (standardmäßig zehn Minuten) ist und die Person eine kritische Aktion ausführt
- **THEN** fordert das System eine neue Anmeldung beim Anbieter, und eine Anmeldung einer anderen Person oder mit veralteter `auth_time` bestätigt nicht

### Requirement: Passwort vergessen
Das System MUSS (SHALL) auf der Anmeldeseite „Passwort vergessen?“ anbieten. Eine Anfrage mit einer E-Mail-Adresse MUSS immer gleich beantwortet werden, egal ob es dazu einen Zugang gibt. Für einen aktiven Zugang mit Passwort MUSS das System einen Einmal-Link per E-Mail schicken, der nach `PASSWORD_RESET_MINUTES` (Standard: 60 Minuten, erlaubt: 5 bis 1440 Minuten) abläuft; gespeichert wird nur ein Hash des Tokens. Je Zugang DARF höchstens ein Link in fünf Minuten verschickt werden, und der Endpunkt MUSS je IP ratenbegrenzt sein. Mit dem Link setzt die Person ein neues Passwort nach denselben Regeln wie bei Einrichtung und Einladung; danach MÜSSEN alle Sitzungen des Zugangs enden, es entsteht keine neue Sitzung, und die nächste Anmeldung verlangt weiterhin den zweiten Faktor, falls eingerichtet. Eine Anmeldung, die mit dem alten Passwort begonnen wurde und noch auf den zweiten Faktor wartet, MUSS danach ungültig sein. Anforderung und Zurücksetzen MÜSSEN auditiert werden.

#### Scenario: Unbekannte Adresse
- **WHEN** jemand für eine Adresse ohne Zugang einen Link anfordert
- **THEN** antwortet das System genauso wie für eine bekannte Adresse und verschickt nichts

#### Scenario: Passwort zurückgesetzt
- **WHEN** eine Kassenwart:in mit zweitem Faktor über den Link ein neues Passwort setzt
- **THEN** enden alle ihre Sitzungen, das alte Passwort gilt nicht mehr, und die Anmeldung mit dem neuen Passwort fragt nach dem Code aus der App

#### Scenario: Link nur einmal und nur für die konfigurierte Dauer
- **WHEN** ein benutzter oder nach Ablauf von `PASSWORD_RESET_MINUTES` (standardmäßig 60 Minuten) geöffneter Link aufgerufen wird
- **THEN** lehnt das System ihn ab und bietet an, einen neuen anzufordern

#### Scenario: Angefangene Anmeldung mit altem Passwort
- **WHEN** jemand mit dem alten Passwort bis zur Code-Abfrage kommt und das Passwort danach zurückgesetzt wird
- **THEN** wird der Code für diese Anmeldung abgelehnt, und die Anmeldung muss mit dem neuen Passwort neu beginnen

## ADDED Requirements

### Requirement: Konfigurierbare Auth- und Sitzungs-Timeouts
Das System MUSS (SHALL) neben Sitzungs-, Step-Up-, Einladungs- und Portal-Code-Timeouts auch die Laufzeiten für OIDC-Flow-Cookies (`OIDC_FLOW_MINUTES`, Standard 10, Bereich 1–60), Zwischen-Tickets vor dem zweiten Faktor (`LOGIN_TICKET_MINUTES`, Standard 5, Bereich 1–60), Passwort-Reset-Links (`PASSWORD_RESET_MINUTES`, Standard 60, Bereich 5–1440), WebAuthn-Challenges (`WEBAUTHN_CHALLENGE_MINUTES`, Standard 5, Bereich 1–60) und OAuth-Autorisierungscodes (`OAUTH_CODE_MINUTES`, Standard 5, Bereich 1–60) über Umgebungsvariablen konfigurierbar machen. Ungültige Werte (keine ganze Zahl oder außerhalb der Grenzen) MÜSSEN (SHALL) den Serverstart mit einer Fehlermeldung abbrechen; leere Werte MÜSSEN (SHALL) wie nicht gesetzte Werte auf den Standard zurückfallen.

#### Scenario: Ungültiger Timeout-Wert stoppt Serverstart
- **WHEN** beim Start eine Timeout-Variable wie `SESSION_IDLE_HOURS=2161` oder `STEP_UP_MINUTES=10m` gesetzt ist
- **THEN** bricht der Serverstart mit einer Fehlermeldung ab, die Variable und erlaubten Bereich nennt
