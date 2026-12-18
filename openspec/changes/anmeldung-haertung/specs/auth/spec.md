## MODIFIED Requirements

### Requirement: Ratenbegrenzung und Sperre
Das System MUSS (SHALL) Authentifizierungs-Endpunkte je Konto und je IP ratenbegrenzen und nach 5 Fehlversuchen eine progressive Sperre anwenden, ohne Captcha von Drittanbietern. Ein Anmeldeversuch mit Passwort oder Code während einer laufenden Sperre MUSS (SHALL) abgelehnt werden, ohne den Fehlerzähler oder das Ende der Sperre zu ändern, damit niemand ein fremdes Konto auf Dauer gesperrt halten kann. Dasselbe MUSS (SHALL) für Step-up-Codes und für die Passwort-Bestätigung des ersten zweiten Faktors aus einer bestehenden Sitzung gelten: Während einer Sperre werden sie weder geprüft noch gezählt. Falsche Passwörter bei der Bestätigung des ersten zweiten Faktors MÜSSEN (SHALL) wie ein falscher Step-up-Code zur Sperre zählen; der Fehlversuch, der die Sperre auslöst, MUSS die Sitzung beenden. Eine ratenbegrenzte Antwort MUSS in Sekunden oder Minuten angeben, wie lange zu warten ist. Das Anfordern eines Anmeldecodes für Mitglieder MUSS je IP innerhalb eines Fensters von einer Minute begrenzt werden; die Grenzen für das Prüfen von Codes MÜSSEN unverändert bleiben.

#### Scenario: Progressive Verzögerung
- **WHEN** ein Konto 5 fehlgeschlagene Anmeldungen in Folge hat
- **THEN** werden weitere Versuche mit zunehmenden Wartezeiten verzögert

#### Scenario: Versuche während der Sperre
- **WHEN** während einer laufenden Sperre weitere Passwörter oder Codes eingegeben werden, auch richtige
- **THEN** antwortet das System mit 401, und Fehlerzähler und Ende der Sperre bleiben unverändert

#### Scenario: Step-up oder Einrichtung während der Sperre
- **WHEN** das Konto gesperrt ist und aus einer älteren Sitzung ein Step-up-Code oder das Passwort zur Einrichtung des zweiten Faktors eingegeben wird
- **THEN** antwortet das System mit 401, ohne Code oder Passwort zu prüfen, und die Sperre bleibt unverändert

#### Scenario: Falsches Passwort bei der Einrichtung des zweiten Faktors
- **WHEN** eine angemeldete Person ohne zweiten Faktor beim Einrichten von TOTP oder eines Passkeys zum fünften Mal ein falsches Passwort eingibt
- **THEN** wird das Konto gesperrt und ihre Sitzung beendet

#### Scenario: Zu viele Code-Anforderungen
- **WHEN** ein Mitglied von einer IP mehr als 10-mal innerhalb einer Minute Anmeldecodes anfordert
- **THEN** sagt die Antwort, höchstens eine Minute zu warten, mit der Wartezeit in Sekunden

### Requirement: MFA des Identitätsanbieters als zweiter Faktor
Das System MUSS (SHALL), wenn der Betrieb es einschaltet (standardmäßig aus), eine OIDC-Anmeldung als zweiten Faktor anerkennen, deren ID-Token MFA belegt: `amr` enthält einen vom Betrieb als MFA genannten Wert (Standard `mfa`) oder `acr` einen genannten Wert. Der Nachweis MUSS (SHALL) nur zählen, wenn `iss` des Tokens und der in den Vereinseinstellungen eingetragene Issuer beide dem vom Betrieb genannten Issuer (`OIDC_TRUST_MFA_ISSUER`) entsprechen; eine eingetragene Metadaten-Adresse (`/.well-known/…`) DARF NICHT zählen, weil dort die Prüfung der Metadaten gegen den Issuer entfällt. Ist die Einstellung an und kein Issuer genannt, DARF der Server NICHT starten. Jede Sitzung mit Nachweis des Anbieters MUSS den Issuer speichern, auf dem sie beruht; beim Start MUSS der Server solche Sitzungen eines anderen oder keines gespeicherten Issuers löschen. Eine Kombination anderer `amr`-Werte DARF NICHT als MFA gelten, denn `amr` nennt Methoden, keine Anzahl von Faktoren (RFC 8176). Eine solche Sitzung MUSS für die TOTP-Pflicht der Finanzrollen als abgesichert gelten, ihre letzte Bestätigung ist `auth_time` des Tokens. Für kritische Aktionen MUSS eine ältere Bestätigung durch eine neue Anmeldung beim Anbieter (`prompt=login`, `max_age=0`) erneuert werden können, die nur für dieselbe Person mit MFA-Nachweis und einer Anmeldezeit der letzten fünf Minuten zählt. Ohne Nachweis MUSS TOTP wie bisher verlangt werden; Passwort-Anmeldungen ändern sich nicht. Startet der Server mit ausgeschalteter Einstellung, MUSS er alle Sitzungen löschen, die sich auf den Nachweis des Anbieters gestützt haben.

#### Scenario: Token belegt MFA
- **WHEN** die Einstellung an ist und sich eine Kassenwart:in ohne TOTP über OIDC beim genannten Issuer mit `amr` = `mfa` anmeldet
- **THEN** erhält sie eine Sitzung mit Zugriff auf Finanzdaten ohne TOTP-Schritt

#### Scenario: Anderer Issuer
- **WHEN** ein Admin des Vereins die Anmeldung auf einen eigenen Anbieter umstellt und dessen Token `amr` = `mfa` meldet
- **THEN** verlangt das System den eigenen zweiten Faktor des Zugangs wie bisher

#### Scenario: Metadaten-Adresse statt Issuer
- **WHEN** ein Admin des Vereins eine `/.well-known/openid-configuration`-Adresse einträgt, deren Metadaten den vertrauten Issuer behaupten, und das Token `amr` = `mfa` meldet
- **THEN** verlangt das System den eigenen zweiten Faktor des Zugangs wie bisher

#### Scenario: Issuer gewechselt
- **WHEN** der Server mit einem anderen `OIDC_TRUST_MFA_ISSUER` startet und noch Sitzungen mit Nachweis des früheren Issuers oder aus der Zeit vor dieser Änderung bestehen
- **THEN** löscht er sie

#### Scenario: Kein Issuer genannt
- **WHEN** der Server mit `OIDC_TRUST_MFA=true`, aber ohne `OIDC_TRUST_MFA_ISSUER` startet
- **THEN** bricht der Start mit einer Meldung ab, die die fehlende Einstellung nennt

#### Scenario: Kein Nachweis
- **WHEN** das ID-Token keinen konfigurierten `amr`- oder `acr`-Wert trägt, etwa eine passwortlose SMS-Anmeldung mit `amr` = `otp` und `sms`
- **THEN** verlangt das System TOTP wie bisher

#### Scenario: Vertrauen beim Neustart ausgeschaltet
- **WHEN** der Server mit ausgeschalteter Einstellung startet und noch Sitzungen mit Nachweis des Anbieters bestehen, auch ungenutzte
- **THEN** löscht er sie, sodass sie auch nach einem späteren Wiedereinschalten nicht mehr gelten

#### Scenario: Step-up beim Anbieter
- **WHEN** die Anmeldezeit einer solchen Sitzung älter als zehn Minuten ist und die Person eine kritische Aktion ausführt
- **THEN** fordert das System eine neue Anmeldung beim Anbieter, und eine Anmeldung einer anderen Person oder mit veralteter `auth_time` bestätigt nicht

### Requirement: Anmeldung und zweiter Faktor mit Passkey
Das System MUSS (SHALL) Passkeys (WebAuthn/FIDO2) als zweiten Faktor unterstützen: angemeldete Benutzer:innen MÜSSEN Passkeys registrieren, benennen und entfernen können, und eine passwortlose Anmeldung per Passkey MUSS als mit zweitem Faktor bestätigt gelten. Registrierung und Anmeldung MÜSSEN User-Verification verlangen, die Challenge MUSS kurzlebig und einmalig sein, und RP-ID und Herkunft MÜSSEN gegen den Request-Host geprüft werden. Eine geprüfte Passkey-Anmeldung MUSS (SHALL) auch während einer Sperre durch falsche Passwörter oder Codes gelingen, ohne diese Sperre aufzuheben. Das Entfernen eines Passkeys MUSS (SHALL) in derselben Transaktion alle anderen Sitzungen des Zugangs beenden.

#### Scenario: Passkey registrieren
- **WHEN** eine angemeldete Benutzer:in ohne zweiten Faktor einen Passkey registriert und mit ihrem Passwort bestätigt
- **THEN** wird der öffentliche Schlüssel gespeichert, der Zugang gilt als mit zweitem Faktor eingerichtet und es werden zehn Wiederherstellungscodes ausgegeben

#### Scenario: Passwortlose Anmeldung
- **WHEN** eine Benutzer:in mit registriertem Passkey „Mit Passkey anmelden" wählt und die User-Verification besteht
- **THEN** wird die Sitzung angelegt und als zweiter Faktor bestätigt, ohne Passwort oder TOTP-Code

#### Scenario: Passkey trotz Sperre
- **WHEN** jemand das Konto mit falschen Passwörtern gesperrt hat und die Inhaber:in sich mit ihrem Passkey anmeldet
- **THEN** wird die Sitzung angelegt, und die Passwort-Sperre läuft weiter

#### Scenario: Passkey als zweiter Faktor nach dem Passwort
- **WHEN** eine Benutzer:in mit zweitem Faktor das Passwort eingibt und danach einen Passkey statt eines TOTP-Codes verwendet
- **THEN** wird die Sitzung angelegt und als zweiter Faktor bestätigt

#### Scenario: Abgelaufene oder fremde Challenge abgelehnt
- **WHEN** eine Passkey-Antwort mit abgelaufener, bereits benutzter oder nicht zum Request-Host passender Challenge eintrifft
- **THEN** lehnt das System die Anmeldung ab und legt keine Sitzung an

#### Scenario: Letzten Passkey entfernen
- **WHEN** eine Benutzer:in ihren einzigen Passkey entfernt und kein TOTP eingerichtet ist
- **THEN** gilt der Zugang nicht mehr als mit zweitem Faktor eingerichtet und schreibende Finanzaktionen werden wieder abgelehnt

#### Scenario: Passkey entfernen beendet andere Sitzungen
- **WHEN** eine Benutzer:in einen Passkey entfernt, etwa den eines verlorenen Geräts
- **THEN** enden alle anderen Sitzungen dieses Zugangs, auch die mit diesem Passkey geöffneten; die aktuelle Sitzung bleibt

#### Scenario: Zweiten Faktor eines Zugangs zurücksetzen
- **WHEN** eine verwaltende Person den zweiten Faktor eines Zugangs zurücksetzt, dessen einziger Faktor ein Passkey ist
- **THEN** werden auch die Passkeys dieses Zugangs entfernt, sodass er nicht an das verlorene Gerät gebunden bleibt, und die Person richtet einen neuen zweiten Faktor ein
