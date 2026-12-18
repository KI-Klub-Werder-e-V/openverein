## Why

Eine Prüfung von `ovctl` und der Entwicklungs-Compose-Datei hat drei Fehler im Betrieb gefunden:

- Liegt der Sicherungsordner unter einem Pfad mit Leerzeichen, zerlegt das Aufräumen alter Sicherungen die Pfade an den Leerzeichen. Alte Sicherungen bleiben liegen, und `rm -rf` bekommt Pfadstücke, die auf etwas anderes zeigen können.
- Bricht eine Sicherung ab (etwa weil `pg_dump` scheitert), bleibt ein halber Ordner `openverein-<Zeitstempel>` liegen. Er zählt beim Aufräumen als neueste Sicherung und verdrängt eine vollständige, und `ovctl doctor` meldet ihn als „Letzte Sicherung“.
- `docker compose --profile app up` aus der README startet die App nicht: Das Image läuft mit `NODE_ENV=production` und verlangt `DATA_KEY`, die Compose-Datei setzt ihn nicht.

## What Changes

- `ovctl backup` schreibt in `openverein-<Zeitstempel>.partial` und benennt den Ordner erst nach dem Schreiben von `SHA256SUMS` um. Scheitert vorher etwas, entfernt die Aufräumroutine beim Beenden den halben Ordner.
- Aufräumen, `ovctl doctor` und das Zurückrollen in `ovctl update` sehen nur fertige Sicherungen (`openverein-JJJJMMTT-HHMMSS`).
- Das Aufräumen trennt Pfade nur an Zeilenenden (`xargs -r -d '\n'`).
- `docker-compose.yml` setzt für den Dienst `app` `DATA_KEY` mit dem Entwicklungsschlüssel aus `src/server/config.ts` als Vorgabe.

## Capabilities

### Modified Capabilities
- `platform`: Sicherungen zählen erst, wenn sie vollständig sind; Sicherungsordner dürfen Leerzeichen enthalten.

## Impact

Geändert: `ovctl`, `docker-compose.yml`. Neu: `tests/ovctl.test.ts` (ovctl gegen einen `docker`-Ersatz im PATH, ohne Container). Bestehende Sicherungsordner behalten ihre Namen und zählen weiter. Keine Migration, keine neue Abhängigkeit.
