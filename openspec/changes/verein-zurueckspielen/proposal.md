## Warum

Ein Betreiber hostet mehrere Vereine auf einer Installation (`MULTI_TENANT=true`). Löscht ein Verein versehentlich seine Mitglieder oder läuft ein Import schief, hilft heute nur `ovctl restore`. Das setzt alle Vereine zurück, auch die, die seither weitergearbeitet haben. In `docs/operations.md` steht deshalb: „Backups je Verein gibt es noch nicht“.

## Was sich ändert

- `./ovctl restore-club <ordner> <hostname>` spielt einen einzelnen Verein aus einer normalen Sicherung zurück. Ein zweites Sicherungsformat gibt es nicht.
- Ablauf: Prüfsummen prüfen, bestätigen, den jetzigen Stand sichern, die Sicherung in eine Hilfsdatenbank auf demselben Postgres laden, dort die Migrationen nachholen und den Verein in einer Transaktion ersetzen. Die Hilfsdatenbank wird immer gelöscht, auch nach einem Fehler.
- Personen, die nach der Sicherung gelöscht wurden, sind schon beim Abschluss der Transaktion wieder anonymisiert. Kein Nutzer sieht sie zwischendurch. Der Start des Servers benutzt dieselbe Funktion.
- Sitzungen, Anmeldecodes, Einladungs- und Passwort-Links kommen nicht zurück. Zugriffstokens, Kalender-Links, Passkeys und Wiederherstellungscodes gelten nur weiter, wenn sie auch heute noch gelten.
- Nichts aus der Sicherung wird noch einmal versandt: Offene E-Mails gelten als übersprungen, offene Webhook-Zustellungen und Aufgaben als fehlgeschlagen. Abmeldungen, Adresssperren und schon verschickte Glückwünsche von heute bleiben erhalten.
- Neuer Eintrag `tenant.restored` in `operator_event`, dazu ein Eintrag im Änderungsprotokoll des Vereins.

## Bewusst nicht

- Keine Route in der Betreiber-API und keine Oberfläche: Die Sicherungen liegen auf dem Server, den der Betreiber per `ovctl` verwaltet.
- Kein Zusammenführen: Der Verein hat danach den Stand der Sicherung. Was er seither eingegeben hat, steht nur noch in der Sicherung, die der Befehl vorher anlegt.
- Ein vom Betreiber gelöschter Verein kommt so nicht zurück. Die Löschung nach AVV gilt.

## Folgen

- Braucht wie das Löschen eines Vereins eine Datenbankverbindung als Superuser (im mitgelieferten Docker-Setup gegeben) und vorübergehend Platz für eine zweite Kopie der Datenbank.
- Die App hält nur für die Sicherung vorher kurz an. Während des Zurückspielens arbeiten die anderen Vereine weiter; ihre E-Mails können so lange warten.
