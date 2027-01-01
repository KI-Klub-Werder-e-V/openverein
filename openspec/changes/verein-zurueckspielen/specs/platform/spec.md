## ADDED Requirements

### Requirement: Einen einzelnen Verein zurückspielen
Das System MUSS (SHALL) mit `ovctl restore-club <ordner> <hostname>` einen Verein aus einer Sicherung der ganzen Installation zurückspielen, ohne Daten oder Dateien anderer Vereine zu ändern. Es MUSS vorher die Prüfsummen prüfen und den jetzigen Stand sichern, eine ältere Sicherung auf das heutige Datenbankschema bringen und den Verein in einer einzigen Transaktion ersetzen; scheitert ein Schritt, MUSS der Verein unverändert bleiben. Die Hilfsdatenbank MUSS danach gelöscht sein, auch nach einem Fehler. Das Zurückspielen MUSS in `operator_event` und im Änderungsprotokoll des Vereins stehen.

#### Scenario: Ein Verein kommt zurück, der andere bleibt
- **WHEN** Verein A und Verein B nach der Sicherung Daten ändern und der Betreiber Verein A zurückspielt
- **THEN** hat Verein A den Stand der Sicherung samt fehlender Dateien, und Verein B behält seine neueren Daten

#### Scenario: Fehler beim Zurückspielen
- **WHEN** ein Schritt scheitert, zum Beispiel weil eine Zeile auf Daten verweist, die es nicht gibt
- **THEN** bleibt Verein A auf dem Stand von vorher, und der Befehl nennt den Grund

#### Scenario: Gespeicherte Datei fehlt auf dem Server
- **WHEN** eine Datei des Vereins im Speicher fehlt und der Betreiber ihn aus einer Sicherung mit dieser Datei zurückspielt
- **THEN** nennt die Sicherung des jetzigen Stands die fehlende Datei, gilt nicht als vollständig, und der Verein kommt samt Datei zurück; ein normales `ovctl backup` scheitert weiterhin

#### Scenario: Unbekannter oder neu vergebener Hostname
- **WHEN** die Sicherung keinen Verein mit dem Hostnamen enthält, der Hostname heute einem anderen Verein gehört oder der Verein heute anders heißt
- **THEN** lehnt der Befehl mit einer verständlichen Meldung ab und ändert nichts

### Requirement: Löschungen gelten auch nach dem Zurückspielen eines Vereins
Das System MUSS (SHALL) beim Zurückspielen eines Vereins jede Person erneut anonymisieren, die nach der Sicherung gelöscht wurde, bevor der zurückgespielte Stand sichtbar wird, und das heutige Löschprotokoll des Vereins behalten. Einen Verein, den der Betreiber endgültig gelöscht hat, DARF es NICHT (SHALL NOT) zurückspielen.

#### Scenario: Person nach der Sicherung gelöscht
- **WHEN** eine Person nach der Sicherung anonymisiert wurde und der Betreiber ihren Verein zurückspielt
- **THEN** ist die Person weiterhin anonymisiert, und der Eintrag im Löschprotokoll ist noch da

#### Scenario: Verein vom Betreiber gelöscht
- **WHEN** der Betreiber einen Verein zurückspielen will, den er nach der Sicherung gelöscht hat
- **THEN** lehnt der Befehl ab, und der Verein bleibt gelöscht

### Requirement: Zurückgespielte Zugänge und offener Versand
Das System DARF beim Zurückspielen eines Vereins Sitzungen, Anmeldecodes, Einladungs- und Passwort-Links aus der Sicherung NICHT (SHALL NOT) wieder gültig machen. Zugriffstokens, Kalender-Links, Passkeys und Wiederherstellungscodes MÜSSEN (SHALL) ungültig sein, wenn sie heute nicht mehr gelten. E-Mails, Webhook-Zustellungen und Aufgaben, die in der Sicherung noch offen waren, MÜSSEN als nicht ausgeführt gekennzeichnet sein und DÜRFEN NICHT noch einmal laufen, auch wenn ihr Versand beim Zurückspielen gerade lief. Abmeldungen und Adresssperren von heute MÜSSEN erhalten bleiben.

#### Scenario: Offene E-Mail in der Sicherung
- **WHEN** die Sicherung eine E-Mail in der Warteschlange enthält und der Verein zurückgespielt wird
- **THEN** wird sie nicht versandt und steht als übersprungen mit Grund im Versandprotokoll

#### Scenario: Widerrufenes Token
- **WHEN** ein Zugriffstoken nach der Sicherung widerrufen wurde und der Verein zurückgespielt wird
- **THEN** bleibt das Token ungültig
